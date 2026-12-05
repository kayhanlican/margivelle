"""Tests for email verification: new signups and changed addresses.

A signup is only pending until its emailed code is entered; the account is
created then.  An existing account that changes its email is locked to the
verify screen until the new address is confirmed.
"""

import datetime

import pytest
from conftest import JORDAN, TAYLOR, latest_code, login, query_one, run_sql

import margivelle
from margivelle.api.common import db_time

NEW = "new.person@example.com"
SIGNUP = "/api/v1/accounts"
SIGNUP_VERIFY = "/api/v1/accounts/signup/verify"
SIGNUP_RESEND = "/api/v1/accounts/signup/resend"
PENDING = "/api/v1/accounts/signup"
VERIFY = "/api/v1/accounts/me/verify-email"
RESEND = "/api/v1/accounts/me/verify-email/resend"


def signup(client, email=NEW, password="longpassword", role="substitute"):
    """Start a signup and return its JSON (no account exists yet)."""
    response = client.post(
        SIGNUP,
        json={
            "fullname": "New Person",
            "email": email,
            "password": password,
            "role": role,
        },
    )
    assert response.status_code == 202
    return response.get_json()


def finish(client, code):
    """POST the signup code."""
    return client.post(SIGNUP_VERIFY, json={"code": code})


def users_with(email=NEW):
    """Return how many accounts use email."""
    return query_one("SELECT COUNT(*) FROM users WHERE email = ?", (email,))[0]


def age_signup_code(email=NEW, seconds=120):
    """Pretend the signup code was sent a while ago (past the resend wait)."""
    run_sql(
        "UPDATE pending_signups SET sent_at = ? WHERE email = ?",
        (db_time(-datetime.timedelta(seconds=seconds)), email),
    )


# Signup -------------------------------------------------------------------


def test_signup_emails_a_code_and_creates_no_account(client):
    """Signing up sends a code; the address has no account until it is used."""
    body = signup(client)
    assert body["email"] == NEW
    assert body["verification_email_sent"] is True
    sent = margivelle.mail.SENT_EMAILS[-1]
    assert sent["to"] == NEW
    assert "verification code" in sent["subject"]
    assert len(latest_code(NEW)) == 6
    assert users_with() == 0
    assert client.get("/api/v1/accounts/sessions/me").status_code == 401
    # Only hashes of the code and the browser token are stored.
    code_hash, token_hash = query_one(
        "SELECT code_hash, token_hash FROM pending_signups"
    )
    assert latest_code(NEW) not in code_hash
    assert client.get_cookie("margivelle_signup").value not in token_hash


def test_verify_page_reads_the_pending_signup(client):
    """The verify page can show which address the code went to."""
    signup(client, role="teacher")
    body = client.get(PENDING).get_json()
    assert body["email"] == NEW
    assert body["role"] == "teacher"


def test_no_signup_in_this_browser_is_404(client):
    """Without the signup cookie there is nothing to verify."""
    assert client.get(PENDING).status_code == 404
    assert finish(client, "123456").status_code == 404
    assert client.post(SIGNUP_RESEND).status_code == 404


def test_correct_code_creates_and_logs_in_the_account(client):
    """The emailed code creates a verified account and logs it in."""
    signup(client, role="teacher")
    response = finish(client, latest_code(NEW))
    assert response.status_code == 201
    body = response.get_json()
    assert body["email_verified"] is True
    assert body["role"] == "teacher"
    assert users_with() == 1
    assert query_one("SELECT COUNT(*) FROM pending_signups")[0] == 0
    assert client.get("/api/v1/accounts/sessions/me").status_code == 200
    assert client.get_cookie("margivelle_signup") is None
    # The password chosen at signup is the account's password.
    client.delete("/api/v1/accounts/sessions")
    assert login(client, NEW, "longpassword").status_code == 200


def test_code_may_contain_spaces(client):
    """A code typed as '123 456' still works."""
    signup(client)
    code = latest_code(NEW)
    assert finish(client, f"{code[:3]} {code[3:]}").status_code == 201


@pytest.mark.parametrize("code", ["12345", "1234567", "12ab56", ""])
def test_malformed_code_is_rejected(client, code):
    """Only six digits are accepted, and they don't count as a wrong guess."""
    signup(client)
    assert finish(client, code).status_code == 400
    assert query_one("SELECT attempts FROM pending_signups")[0] == 0


def test_five_wrong_codes_cancel_the_code(client):
    """The fifth wrong guess cancels the code, even for the right one."""
    signup(client)
    right = latest_code(NEW)
    wrong = "000000" if right != "000000" else "111111"
    for _ in range(4):
        assert finish(client, wrong).status_code == 400
    assert finish(client, wrong).status_code == 429
    assert finish(client, right).status_code == 429
    assert users_with() == 0


def test_expired_code_is_rejected(client):
    """A code past its expiry no longer works."""
    signup(client)
    run_sql(
        "UPDATE pending_signups SET expires_at = ?",
        (db_time(-datetime.timedelta(minutes=1)),),
    )
    response = finish(client, latest_code(NEW))
    assert response.status_code == 400
    assert "expired" in response.get_json()["message"]


def test_resend_waits_then_replaces_the_code(client):
    """A new code needs a short wait; afterwards only the new code works."""
    signup(client)
    old = latest_code(NEW)
    assert client.post(SIGNUP_RESEND).status_code == 429
    age_signup_code()
    assert client.post(SIGNUP_RESEND).status_code == 204
    new = latest_code(NEW)
    if new != old:
        assert finish(client, old).status_code == 400
    assert finish(client, new).status_code == 201


def test_signing_up_again_replaces_the_pending_signup(client):
    """A second signup with the same address keeps only the newest one."""
    signup(client, password="firstpassword")
    signup(client, password="secondpassword")
    assert query_one("SELECT COUNT(*) FROM pending_signups")[0] == 1
    assert finish(client, latest_code(NEW)).status_code == 201
    client.delete("/api/v1/accounts/sessions")
    assert login(client, NEW, "secondpassword").status_code == 200


def test_cancel_forgets_the_signup(client):
    """'Use a different email' drops the pending signup."""
    signup(client)
    assert client.delete(PENDING).status_code == 204
    assert query_one("SELECT COUNT(*) FROM pending_signups")[0] == 0
    assert client.get(PENDING).status_code == 404


def test_quitting_leaves_nothing_and_the_same_signup_works_again(client):
    """Leaving the verify page is as if the signup never happened."""
    signup(client)
    assert client.delete(PENDING).status_code == 204
    assert users_with() == 0
    assert query_one("SELECT COUNT(*) FROM pending_signups")[0] == 0
    response = login(client, NEW, "longpassword")
    assert "No account uses this email" in response.get_json()["message"]
    # The same email and password can sign up again right away.
    signup(client)
    assert finish(client, latest_code(NEW)).status_code == 201
    assert users_with() == 1


def test_signup_cookie_ends_with_the_browser(client):
    """The signup cookie is not kept after the browser closes."""
    response = client.post(
        SIGNUP,
        json={"fullname": "New Person", "email": NEW, "password": "longpassword"},
    )
    cookie = response.headers["Set-Cookie"]
    assert "margivelle_signup=" in cookie
    assert "Max-Age" not in cookie
    assert "Expires" not in cookie


def test_abandoned_signups_are_forgotten(client):
    """A signup left for over an hour after its code expired is deleted."""
    signup(client)
    run_sql(
        "UPDATE pending_signups SET expires_at = ?",
        (db_time(-datetime.timedelta(hours=2)),),
    )
    signup(client, email="someone.else@example.com")
    emails = query_one("SELECT group_concat(email) FROM pending_signups")[0]
    assert emails == "someone.else@example.com"


def test_signup_for_a_used_address_conflicts(client):
    """An address that already has an account cannot sign up again."""
    response = client.post(
        SIGNUP,
        json={"fullname": "Dup", "email": JORDAN.upper(), "password": "longpassword"},
    )
    assert response.status_code == 409
    assert query_one("SELECT COUNT(*) FROM pending_signups")[0] == 0


def test_address_taken_before_verifying_conflicts(client):
    """If the address gets an account meanwhile, the code cannot create another."""
    signup(client)
    run_sql("UPDATE users SET email = ? WHERE email = ?", (NEW, TAYLOR))
    assert finish(client, latest_code(NEW)).status_code == 409


def test_failed_send_still_saves_the_signup(client, monkeypatch):
    """If the email can't be sent, the signup waits and a resend can retry."""

    def fail(*_args, **_kwargs):
        raise OSError("SMTP down")

    monkeypatch.setattr(margivelle.mail, "send_verification_code_email", fail)
    assert signup(client)["verification_email_sent"] is False
    assert query_one("SELECT COUNT(*) FROM pending_signups")[0] == 1


# Changed address ------------------------------------------------------------


def test_verified_account_cannot_resend(client):
    """Seeded accounts are verified; there is nothing to resend."""
    login(client, JORDAN)
    assert client.get("/api/v1/accounts/sessions/me").get_json()["email_verified"]
    assert client.post(RESEND).status_code == 409


def test_email_change_needs_verifying_again(client):
    """A changed address gets a code and locks the account until verified."""
    login(client, TAYLOR)
    response = client.post(
        "/api/v1/accounts/me/email",
        json={"email": "taylor.new@example.com", "current_password": "password123"},
    )
    assert response.status_code == 200
    assert response.get_json()["email_verified"] is False
    response = client.get("/api/v1/classes")
    assert response.status_code == 403
    assert "Verify your email" in response.get_json()["message"]
    # Settings stay reachable, so the verify screen can follow the theme.
    settings = client.patch("/api/v1/accounts/me/settings", json={"theme": "dark"})
    assert settings.status_code == 200
    stored = query_one("SELECT code_hash FROM email_verifications")[0]
    assert latest_code("taylor.new@example.com") not in stored
    response = client.post(VERIFY, json={"code": latest_code("taylor.new@example.com")})
    assert response.status_code == 200
    assert client.get("/api/v1/classes").status_code == 200
    assert query_one("SELECT COUNT(*) FROM email_verifications")[0] == 0


def test_changed_address_can_be_corrected_before_verifying(client):
    """A mistyped new address can be changed again; the code follows it."""
    login(client, TAYLOR)
    client.post(
        "/api/v1/accounts/me/email",
        json={"email": "typo@exmaple.com", "current_password": "password123"},
    )
    run_sql(
        "UPDATE email_verifications SET sent_at = ?",
        (db_time(-datetime.timedelta(seconds=120)),),
    )
    response = client.post(
        "/api/v1/accounts/me/email",
        json={"email": NEW, "current_password": "password123"},
    )
    assert response.status_code == 200
    assert client.post(VERIFY, json={"code": latest_code(NEW)}).status_code == 200


# Sending ------------------------------------------------------------------


class FakeSMTP:
    """Records the messages an SMTP server would have sent."""

    sent = []

    def __init__(self, host, port, timeout):
        """Accept the connection settings."""
        self.address = (host, port, timeout)

    def __enter__(self):
        """Open the connection."""
        return self

    def __exit__(self, *_exc):
        """Close the connection."""

    def starttls(self):
        """Pretend to upgrade to TLS."""

    def login(self, username, password):
        """Pretend to log in."""

    def send_message(self, message):
        """Record the message."""
        FakeSMTP.sent.append(message)


def test_real_email_uses_sender_and_reply_to(client, monkeypatch):
    """Sent mail comes from MAIL_SENDER and replies go to MAIL_REPLY_TO."""
    config = margivelle.app.config
    monkeypatch.setitem(config, "MAIL_SUPPRESS", False)
    monkeypatch.setitem(config, "MAIL_SENDER", "Margivelle <no-reply@margivelle.com>")
    monkeypatch.setitem(config, "MAIL_REPLY_TO", "support@margivelle.com")
    monkeypatch.setattr(margivelle.mail.smtplib, "SMTP", FakeSMTP)
    FakeSMTP.sent.clear()
    signup(client)
    message = FakeSMTP.sent[-1]
    assert message["From"] == "Margivelle <no-reply@margivelle.com>"
    assert message["To"] == NEW
    assert message["Reply-To"] == "support@margivelle.com"
    assert "verification code" in message["Subject"]
