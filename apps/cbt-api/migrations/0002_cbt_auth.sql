CREATE TABLE cbt_oidc_states (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    state_hash text NOT NULL UNIQUE,
    nonce_hash text NOT NULL,
    nonce_encrypted text NOT NULL,
    pkce_verifier_encrypted text NOT NULL,
    return_to text NOT NULL,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_oidc_states_expiry
    ON cbt_oidc_states (expires_at)
    WHERE consumed_at IS NULL;

CREATE TABLE cbt_auth_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    user_external_id uuid NOT NULL,
    role text NOT NULL CHECK (role IN ('student', 'teacher', 'proctor', 'committee', 'coordinator', 'admin')),
    token_hash text NOT NULL UNIQUE,
    device_id text,
    expires_at timestamptz NOT NULL,
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cbt_auth_sessions_user_active
    ON cbt_auth_sessions (school_id, user_external_id, expires_at)
    WHERE revoked_at IS NULL;
