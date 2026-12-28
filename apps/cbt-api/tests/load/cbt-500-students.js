import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { SharedArray } from 'k6/data';
import { uuidv4 } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

// BE-CBT-09 load gate. Run only against staging with synthetic sessions.
const baseUrl = __ENV.CBT_API_BASE_URL || 'http://127.0.0.1:8090';
const examId = __ENV.CBT_EXAM_ID;
const autosaveCount = Number(__ENV.CBT_AUTOSAVE_COUNT || 3);
const sessionCookies = new SharedArray('cbt_session_cookies', () => {
  const path = __ENV.CBT_SESSION_COOKIES_FILE;
  if (!path) return [];
  return open(path)
    .split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean);
});

export const cbtStartDuration = new Trend('cbt_start_duration', true);
export const cbtQuestionDuration = new Trend('cbt_question_duration', true);
export const cbtAutosaveDuration = new Trend('cbt_autosave_duration', true);
export const cbtSubmitDuration = new Trend('cbt_submit_duration', true);
export const cbtFlowErrors = new Rate('cbt_flow_errors');
export const cbtSuccessfulSubmits = new Counter('cbt_successful_submits');

export const options = {
  scenarios: {
    cbt_500_students: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 125 },
        { duration: '30s', target: 250 },
        { duration: '60s', target: 500 },
        { duration: __ENV.CBT_STEADY_DURATION || '2m', target: 500 },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.001'],
    cbt_flow_errors: ['rate<0.001'],
    cbt_start_duration: ['p(95)<2000'],
    cbt_autosave_duration: ['p(95)<300'],
    cbt_submit_duration: ['p(95)<500'],
    checks: ['rate>0.995'],
  },
};

function authHeaders(cookie) {
  return {
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Cookie: `cbt_session=${cookie}`,
    },
  };
}

function failFlow() {
  cbtFlowErrors.add(1);
}

export default function () {
  if (!examId || sessionCookies.length === 0) {
    throw new Error('CBT_EXAM_ID and CBT_SESSION_COOKIES_FILE are required for staging load tests');
  }

  const cookie = sessionCookies[(__VU - 1) % sessionCookies.length];
  const request = authHeaders(cookie);
  const start = http.post(
    `${baseUrl}/student/exams/${examId}/start`,
    JSON.stringify({ room_token: __ENV.CBT_ROOM_TOKEN || '000000', device_id: `load-vu-${__VU}` }),
    request,
  );
  cbtStartDuration.add(start.timings.duration);
  const started = check(start, { 'start is accepted or resumed': (response) => response.status === 200 });
  if (!started) {
    failFlow();
    return;
  }

  const sessionId = start.json('data.id');
  if (!sessionId) {
    failFlow();
    return;
  }

  const questions = http.get(`${baseUrl}/student/sessions/${sessionId}/questions`, request);
  cbtQuestionDuration.add(questions.timings.duration);
  const questionOk = check(questions, {
    'questions are available': (response) => response.status === 200,
  });
  if (!questionOk) {
    failFlow();
    return;
  }

  const questionId = questions.json('data.0.question_id');
  if (!questionId) {
    failFlow();
    return;
  }

  let revision = Number(questions.json('data.0.server_revision') || 0);
  for (let index = 0; index < autosaveCount; index += 1) {
    const save = http.put(
      `${baseUrl}/student/sessions/${sessionId}/answers/${questionId}`,
      JSON.stringify({
        operation_id: uuidv4(),
        base_revision: revision,
        answer: 'A',
        is_flagged: false,
      }),
      request,
    );
    cbtAutosaveDuration.add(save.timings.duration);
    const saved = check(save, { 'autosave is accepted': (response) => response.status === 200 });
    if (!saved) {
      failFlow();
      return;
    }
    revision = Number(save.json('data.server_revision') || revision + 1);
    sleep(1);
  }

  const prepare = http.post(`${baseUrl}/student/sessions/${sessionId}/submit/prepare`, null, request);
  if (!check(prepare, { 'submit prepare is accepted': (response) => response.status === 200 })) {
    failFlow();
    return;
  }

  const submit = http.post(
    `${baseUrl}/student/sessions/${sessionId}/submit`,
    JSON.stringify({ operation_id: uuidv4() }),
    request,
  );
  cbtSubmitDuration.add(submit.timings.duration);
  if (check(submit, { 'submit is accepted': (response) => response.status === 200 })) {
    cbtSuccessfulSubmits.add(1);
    cbtFlowErrors.add(0);
  } else {
    failFlow();
  }
}
