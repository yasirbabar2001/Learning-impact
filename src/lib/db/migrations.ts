/** Append-only: never edit a migration that has shipped; add a new one instead. */
export const MIGRATIONS: string[] = [
  /* 1: accounts, commerce, learning, certificates */ `
  CREATE TABLE companies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    designation TEXT NOT NULL DEFAULT '',
    organisation TEXT NOT NULL DEFAULT '',
    company_id TEXT REFERENCES companies(id),
    company_role TEXT CHECK (company_role IN ('manager', 'member')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    xp INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    best_streak INTEGER NOT NULL DEFAULT 0,
    last_active_day TEXT,
    show_on_leaderboard INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    last_login_at TEXT
  );

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);

  CREATE TABLE password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT
  );

  CREATE TABLE course_settings (
    slug TEXT PRIMARY KEY,
    price_pkr INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE orders (
    id TEXT PRIMARY KEY,
    reference TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES users(id),
    company_id TEXT REFERENCES companies(id),
    kind TEXT NOT NULL CHECK (kind IN ('individual', 'seats')),
    course_slug TEXT NOT NULL,
    seats INTEGER NOT NULL DEFAULT 1 CHECK (seats >= 1),
    unit_price_pkr INTEGER NOT NULL,
    amount_pkr INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'awaiting_payment'
      CHECK (status IN ('awaiting_payment', 'submitted', 'approved', 'rejected', 'cancelled')),
    payment_method TEXT NOT NULL DEFAULT '',
    transaction_ref TEXT NOT NULL DEFAULT '',
    proof_file TEXT,
    buyer_note TEXT NOT NULL DEFAULT '',
    admin_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    submitted_at TEXT,
    decided_at TEXT
  );
  CREATE INDEX orders_user ON orders(user_id);
  CREATE INDEX orders_status ON orders(status);

  CREATE TABLE seat_pools (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL REFERENCES companies(id),
    course_slug TEXT NOT NULL,
    order_id TEXT REFERENCES orders(id),
    total INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX seat_pools_company ON seat_pools(company_id, course_slug);

  CREATE TABLE invitations (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    company_id TEXT NOT NULL REFERENCES companies(id),
    course_slug TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
    created_at TEXT NOT NULL,
    accepted_at TEXT,
    accepted_user_id TEXT REFERENCES users(id)
  );
  CREATE INDEX invitations_company ON invitations(company_id);

  CREATE TABLE enrollments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    course_slug TEXT NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('purchase', 'company', 'admin')),
    order_id TEXT REFERENCES orders(id),
    company_id TEXT REFERENCES companies(id),
    extra_attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    completed_at TEXT,
    UNIQUE (user_id, course_slug)
  );

  CREATE TABLE session_progress (
    user_id TEXT NOT NULL REFERENCES users(id),
    course_slug TEXT NOT NULL,
    session_id TEXT NOT NULL,
    cards_seen INTEGER NOT NULL DEFAULT 0,
    lesson_done_at TEXT,
    quiz_attempts INTEGER NOT NULL DEFAULT 0,
    quiz_best INTEGER NOT NULL DEFAULT 0,
    quiz_last INTEGER,
    quiz_passed_at TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, course_slug, session_id)
  );

  -- Every XP award; ref is unique per user so the same achievement never pays twice.
  CREATE TABLE xp_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id),
    ref TEXT NOT NULL,
    label TEXT NOT NULL,
    xp INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (user_id, ref)
  );
  CREATE INDEX xp_events_time ON xp_events(created_at);

  CREATE TABLE badges (
    user_id TEXT NOT NULL REFERENCES users(id),
    badge TEXT NOT NULL,
    earned_at TEXT NOT NULL,
    PRIMARY KEY (user_id, badge)
  );

  CREATE TABLE exam_attempts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    course_slug TEXT NOT NULL,
    question_ids TEXT NOT NULL,
    option_orders TEXT NOT NULL,
    answers TEXT NOT NULL DEFAULT '{}',
    started_at TEXT NOT NULL,
    deadline_at TEXT NOT NULL,
    submitted_at TEXT,
    correct INTEGER,
    total INTEGER NOT NULL,
    percent INTEGER,
    passed INTEGER
  );
  CREATE INDEX exam_attempts_user ON exam_attempts(user_id, course_slug);

  CREATE TABLE certificates (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES users(id),
    course_slug TEXT NOT NULL,
    attempt_id TEXT REFERENCES exam_attempts(id),
    holder_name TEXT NOT NULL,
    percent INTEGER NOT NULL,
    issued_at TEXT NOT NULL,
    revoked_at TEXT,
    UNIQUE (user_id, course_slug)
  );

  CREATE TABLE kv (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  /* 2: account types, e-mail verification codes, company approval */ `
  ALTER TABLE users ADD COLUMN account_type TEXT NOT NULL DEFAULT 'individual' CHECK (account_type IN ('individual', 'company'));
  ALTER TABLE users ADD COLUMN email_verified_at TEXT;
  -- Accounts created before verification existed are treated as verified.
  UPDATE users SET email_verified_at = created_at;
  UPDATE users SET account_type = 'company' WHERE company_role = 'manager';

  ALTER TABLE companies ADD COLUMN status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected'));
  ALTER TABLE companies ADD COLUMN industry TEXT NOT NULL DEFAULT '';
  ALTER TABLE companies ADD COLUMN city TEXT NOT NULL DEFAULT '';
  ALTER TABLE companies ADD COLUMN address TEXT NOT NULL DEFAULT '';
  ALTER TABLE companies ADD COLUMN employees TEXT NOT NULL DEFAULT '';
  ALTER TABLE companies ADD COLUMN ntn TEXT NOT NULL DEFAULT '';
  ALTER TABLE companies ADD COLUMN phone TEXT NOT NULL DEFAULT '';
  ALTER TABLE companies ADD COLUMN reviewed_at TEXT;
  ALTER TABLE companies ADD COLUMN review_note TEXT NOT NULL DEFAULT '';

  CREATE TABLE email_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL CHECK (purpose IN ('verify', 'reset')),
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT
  );
  CREATE INDEX email_codes_user ON email_codes(user_id, purpose);
  `,
  /* 3: referrals and reminder e-mails */ `
  ALTER TABLE users ADD COLUMN ref_code TEXT;
  ALTER TABLE users ADD COLUMN referred_by TEXT REFERENCES users(id) ON DELETE SET NULL;
  ALTER TABLE users ADD COLUMN reminders INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE users ADD COLUMN last_reminded_day TEXT;
  CREATE UNIQUE INDEX users_ref_code ON users(ref_code);
  CREATE INDEX users_referred_by ON users(referred_by);
  `,
  /* 4: admin access is a permission on a normal account (one login for everyone) */ `
  ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;
  `,
  /* 5: gender at sign-up (mobile number becomes required in the forms) */ `
  ALTER TABLE users ADD COLUMN gender TEXT NOT NULL DEFAULT '';
  `,
  /* 6: anonymous page-view counting for the admin visitor charts */ `
  CREATE TABLE visits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visitor TEXT NOT NULL,
    path TEXT NOT NULL,
    referrer TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX visits_created ON visits(created_at);
  CREATE INDEX visits_visitor ON visits(visitor, created_at);
  `,
  /* 7: pay stage by stage (an order can unlock a single stage) */ `
  ALTER TABLE orders ADD COLUMN stage_id TEXT;
  CREATE TABLE stage_unlocks (
    user_id TEXT NOT NULL REFERENCES users(id),
    course_slug TEXT NOT NULL,
    session_id TEXT NOT NULL,
    order_id TEXT REFERENCES orders(id),
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, course_slug, session_id)
  );
  `,
  /* 8: prices and orders in US dollars for learners outside Pakistan */ `
  ALTER TABLE course_settings ADD COLUMN price_usd INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE orders ADD COLUMN currency TEXT NOT NULL DEFAULT 'PKR';
  `,
  /* 9: Learning Impact Team members (free access to every certification, read-only dashboard) */ `
  ALTER TABLE users ADD COLUMN is_team INTEGER NOT NULL DEFAULT 0;
  `,
  /* 10: training suggestions from visitors and learners (Admin > Suggestions) */ `
  CREATE TABLE training_suggestions (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    organisation TEXT NOT NULL DEFAULT '',
    user_id TEXT REFERENCES users(id),
    page TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'planned', 'declined')),
    created_at TEXT NOT NULL
  );
  CREATE INDEX training_suggestions_created ON training_suggestions(created_at);
  `,
  /* 11: free certificates of completion (Basic level of Free & Premium courses) beside verified certificates */ `
  ALTER TABLE certificates ADD COLUMN kind TEXT NOT NULL DEFAULT 'verified';
  `,
  /* 12: one certificate of each kind per learner and course (Basic completion, all-stages completion, verified).
        The original table allowed one certificate per course in total, which blocked the second one. Codes are kept. */ `
  CREATE TABLE certificates_new (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES users(id),
    course_slug TEXT NOT NULL,
    attempt_id TEXT REFERENCES exam_attempts(id),
    holder_name TEXT NOT NULL,
    percent INTEGER NOT NULL,
    issued_at TEXT NOT NULL,
    revoked_at TEXT,
    kind TEXT NOT NULL DEFAULT 'verified',
    UNIQUE (user_id, course_slug, kind)
  );
  INSERT INTO certificates_new (id, code, user_id, course_slug, attempt_id, holder_name, percent, issued_at, revoked_at, kind)
    SELECT id, code, user_id, course_slug, attempt_id, holder_name, percent, issued_at, revoked_at, kind FROM certificates;
  DROP TABLE certificates;
  ALTER TABLE certificates_new RENAME TO certificates;
  CREATE INDEX certificates_user ON certificates(user_id);
  `,
  /* 13: students: chosen at sign-up, with their level of study and the degree or programme they are doing */ `
  ALTER TABLE users ADD COLUMN is_student INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE users ADD COLUMN study_level TEXT NOT NULL DEFAULT '';
  ALTER TABLE users ADD COLUMN study_program TEXT NOT NULL DEFAULT '';
  `,
  /* 14: corporate LMS. A company's employee roster (with roles and departments) beside the existing company account,
        seats, invitations and enrolments; learning paths (onboarding), assignments, live sessions with attendance,
        and pre/post-training assessments. */ `
  CREATE TABLE departments (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL REFERENCES companies(id),
    name TEXT NOT NULL COLLATE NOCASE,
    created_at TEXT NOT NULL,
    UNIQUE (company_id, name)
  );

  CREATE TABLE company_members (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL REFERENCES companies(id),
    user_id TEXT REFERENCES users(id),
    email TEXT NOT NULL COLLATE NOCASE,
    name TEXT NOT NULL,
    employee_no TEXT NOT NULL DEFAULT '',
    job_title TEXT NOT NULL DEFAULT '',
    department_id TEXT REFERENCES departments(id),
    role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin', 'hr', 'trainer', 'employee')),
    is_new_hire INTEGER NOT NULL DEFAULT 0,
    hire_date TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'left')),
    created_at TEXT NOT NULL,
    UNIQUE (company_id, email)
  );
  CREATE INDEX company_members_user ON company_members(user_id);

  CREATE TABLE learning_paths (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL REFERENCES companies(id),
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL DEFAULT 'custom' CHECK (kind IN ('onboarding', 'custom')),
    auto_new_hires INTEGER NOT NULL DEFAULT 0,
    due_days INTEGER NOT NULL DEFAULT 30,
    created_at TEXT NOT NULL
  );

  CREATE TABLE path_courses (
    path_id TEXT NOT NULL REFERENCES learning_paths(id) ON DELETE CASCADE,
    course_slug TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    mandatory INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (path_id, course_slug)
  );

  CREATE TABLE assignments (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL REFERENCES companies(id),
    member_id TEXT NOT NULL REFERENCES company_members(id),
    course_slug TEXT NOT NULL,
    mandatory INTEGER NOT NULL DEFAULT 1,
    due_date TEXT NOT NULL DEFAULT '',
    path_id TEXT REFERENCES learning_paths(id) ON DELETE SET NULL,
    assigned_by TEXT REFERENCES users(id),
    created_at TEXT NOT NULL,
    last_reminded_at TEXT,
    UNIQUE (member_id, course_slug)
  );
  CREATE INDEX assignments_company ON assignments(company_id);

  CREATE TABLE training_sessions (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL REFERENCES companies(id),
    title TEXT NOT NULL,
    course_slug TEXT NOT NULL DEFAULT '',
    trainer_member_id TEXT REFERENCES company_members(id),
    starts_at TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'onsite' CHECK (mode IN ('onsite', 'virtual', 'hybrid')),
    location TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE attendance (
    session_id TEXT NOT NULL REFERENCES training_sessions(id) ON DELETE CASCADE,
    member_id TEXT NOT NULL REFERENCES company_members(id),
    status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'present', 'late', 'absent', 'excused')),
    marked_at TEXT,
    PRIMARY KEY (session_id, member_id)
  );

  CREATE TABLE assessments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    course_slug TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('pre', 'post')),
    question_ids TEXT NOT NULL,
    answers TEXT NOT NULL DEFAULT '{}',
    correct INTEGER,
    total INTEGER NOT NULL,
    percent INTEGER,
    created_at TEXT NOT NULL,
    submitted_at TEXT
  );
  CREATE INDEX assessments_user ON assessments(user_id, course_slug, kind);

  -- Every existing company manager becomes the admin on their company's roster, so nothing changes for them.
  INSERT OR IGNORE INTO company_members (id, company_id, user_id, email, name, job_title, role, created_at)
    SELECT lower(hex(randomblob(16))), company_id, id, email, name, designation, 'admin', created_at FROM users
    WHERE company_id IS NOT NULL AND company_role = 'manager';
  -- Existing employees (members who accepted invitations) join the roster too.
  INSERT OR IGNORE INTO company_members (id, company_id, user_id, email, name, job_title, role, created_at)
    SELECT lower(hex(randomblob(16))), company_id, id, email, name, designation, 'employee', created_at FROM users
    WHERE company_id IS NOT NULL AND company_role = 'member';
  `,
  /* 15: engagement. Today's Learning Challenge answers, career assessment results, the 30-Day Learning Challenge,
        the Learning Community (webinars, sessions, announcements, registrations, student ambassadors), opt-in public
        achievement pages, and first-party engagement events for the admin analytics (no third-party trackers). */ `
  CREATE TABLE daily_answers (
    user_id TEXT NOT NULL REFERENCES users(id),
    day TEXT NOT NULL,
    question_ref TEXT NOT NULL,
    choice INTEGER NOT NULL,
    correct INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, day)
  );

  CREATE TABLE career_results (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id),
    stage TEXT NOT NULL,
    areas TEXT NOT NULL,
    courses TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX career_results_user ON career_results(user_id);

  CREATE TABLE challenge_runs (
    user_id TEXT PRIMARY KEY REFERENCES users(id),
    started_at TEXT NOT NULL,
    completed_at TEXT,
    certificate_code TEXT
  );
  CREATE TABLE challenge_days (
    user_id TEXT NOT NULL REFERENCES users(id),
    day INTEGER NOT NULL,
    choice INTEGER NOT NULL,
    correct INTEGER NOT NULL,
    reflection TEXT NOT NULL DEFAULT '',
    done_at TEXT NOT NULL,
    PRIMARY KEY (user_id, day)
  );

  CREATE TABLE community_items (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('webinar', 'session', 'announcement')),
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    starts_at TEXT NOT NULL DEFAULT '',
    duration_min INTEGER NOT NULL DEFAULT 60,
    host TEXT NOT NULL DEFAULT '',
    link TEXT NOT NULL DEFAULT '',
    published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );
  CREATE TABLE community_registrations (
    item_id TEXT NOT NULL REFERENCES community_items(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    PRIMARY KEY (item_id, user_id)
  );
  CREATE TABLE ambassadors (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
    institution TEXT NOT NULL,
    program TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    motivation TEXT NOT NULL,
    linkedin TEXT NOT NULL DEFAULT '',
    show_publicly INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
    created_at TEXT NOT NULL,
    decided_at TEXT
  );

  CREATE TABLE shares (
    code TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL CHECK (kind IN ('badge', 'course', 'challenge', 'streak')),
    ref TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (user_id, kind, ref)
  );

  CREATE TABLE engagement_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    ref TEXT NOT NULL DEFAULT '',
    user_id TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX engagement_events_kind ON engagement_events(kind, created_at);
  `,
];
