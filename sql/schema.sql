PRAGMA foreign_keys = ON;

CREATE TABLE schools (
    schoolid INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL UNIQUE,
    created DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE users (
    userid INTEGER PRIMARY KEY AUTOINCREMENT,
    schoolid INTEGER NOT NULL,
    fullname VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL COLLATE NOCASE UNIQUE,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (
        role IN ('teacher', 'substitute', 'administrator')
    ),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    created DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (schoolid) REFERENCES schools(schoolid)
);

CREATE TABLE sessions (
    sessionid VARCHAR(36) PRIMARY KEY,
    userid INTEGER NOT NULL,
    created DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires DATETIME NOT NULL,
    FOREIGN KEY (userid) REFERENCES users(userid) ON DELETE CASCADE
);

CREATE TABLE account_requests (
    requestid INTEGER PRIMARY KEY AUTOINCREMENT,
    schoolid INTEGER NOT NULL,
    fullname VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL COLLATE NOCASE,
    requestedrole VARCHAR(20) NOT NULL CHECK (
        requestedrole IN ('teacher', 'substitute', 'administrator')
    ),
    message TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'approved', 'rejected')
    ),
    reviewedby INTEGER,
    reviewed DATETIME,
    created DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (schoolid) REFERENCES schools(schoolid),
    FOREIGN KEY (reviewedby) REFERENCES users(userid) ON DELETE
    SET
        NULL
);

CREATE UNIQUE INDEX unique_pending_request ON account_requests(schoolid, email)
WHERE
    status = 'pending';

CREATE INDEX idx_users_school ON users(schoolid);

CREATE INDEX idx_requests_school_status ON account_requests(schoolid, status);