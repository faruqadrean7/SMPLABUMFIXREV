import flow from './cbt-500-students.js';

// Gate beban 1.000 siswa. Jalankan hanya pada staging dengan akun siswa sintetis.
export const options = {
  scenarios: {
    cbt_1000_students: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '5m', target: 200 },
        { duration: '5m', target: 500 },
        { duration: '5m', target: 800 },
        { duration: '5m', target: 1000 },
        { duration: '20m', target: 1000 },
        { duration: '3m', target: 0 },
      ],
      gracefulRampDown: '60s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.005'],
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    cbt_error_rate: ['rate<0.005'],
    cbt_save_answer_duration: ['p(95)<250'],
    cbt_submit_duration: ['p(95)<500'],
    checks: ['rate>0.995'],
  },
};

export default function () {
  return flow();
}
