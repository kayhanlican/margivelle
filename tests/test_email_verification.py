"""Tests for email verification codes and the sender settings."""

import datetime

import pytest
from conftest import JORDAN, TAYLOR, latest_code, login, query_one, run_sql

import margivelle
from margivelle.api.common import db_time

NEW = "new.person@example.com"
VERIFY = "/api/v1/accounts/me/verify-email"
RESEND = "/api/v1/accounts/me/verify-email/resend"


def signup(client, email=NEW):
    """Create a substitute account; it starts unverified and logged in."""
    response = client.post(
        "/api/v1/accounts",
        json={"fullname": "New Person", "email": email, "password": "longpassword"},
    )
    assert response.status_code == 201
    return response.get_json()


def verify(client, code):
    """POST a verification code."""
    return client.post(VERIFY, json={"code": code})


def age_last_code(email=NEW, seconds=120):
    """Pretend the last code was sent a while ago (past the resend wait)."""
    run_sql(
        "UPDATE email_verifications SET sent_at = ? WHERE email = ?",
        (db_time(-datetime.timedelta(seconds=seconds)), email),
    )


def test_signup_emails_a_six_digit_code(client):
    """A new account gets a code by email and starts unverified."""
    user = signup(client)
    assert user["email_verified"] is False
    assert user["verification_email_sent"] is True
    sent = margivelle.mail.SENT_EMAILS[-1]
    assert sent["to"] == NEW
    assert "verification code" in sent["subject"]
    assert len(latest_code(NEW)) == 6
    # Only a hash of the code is stored.
    stored = query_one("SELECT code_hash FROM email_verifications")[0]
    assert latest_code(NEW) not in stored


def test_unverified_account_can_only_verify(client):
    """Until verified, the account can read itself and settings, nothing else."""
    signup(client)
    assert client.get("/api/v1/accounts/sessions/me").status_code == 200
    response = client.get("/api/v1/classes")
    assert response.status_code == 403
    assert "Verify your email" in response.get_json()["message"]
    settings = client.patch("/api/v1/accounts/me/settings", json={"theme": "dark"})
    assert settings.status_code == 200


def test_correct_code_verifies(client):
    """The emailed code verifies the account and unlocks it."""
    signup(client)
    response = verify(client, latest_code(NEW))
    assert response.status_code == 200
    assert response.get_json()["email_verified"] is True
    assert client.get("/api/v1/classes").status_code == 200
    assert query_one("SELECT COUNT(*) FROM email_verifications")[0] == 0


def test_code_may_contain_spaces(client):
    """A code typed as '123 456' still works."""
    signup(client)
    code = latest_code(NEW)
    assert verify(client, f"{code[:3]} {code[3:]}").status_code == 200


@pytest.mark.parametrize("code", ["12345", "1234567", "12ab56", ""])
def test_malformed_code_is_rejected(client, code):
    """Only six digits are accepted, and they don't count as a wrong guess."""
    signup(client)
    assert verify(client, code).status_code == 400
    assert query_one("SELECT attempts FROM email_verifications")[0] == 0


def test_five_wrong_codes_cancel_the_code(client):
    """The fifth wrong guess cancels the code, even for the right one."""
    signup(client)
    right = latest_code(NEW)
    wrong = "000000" if right != "000000" else "111111"
    for _ in range(4):
        assert verify(client, wrong).status_code == 400
    assert verify(client, wrong).status_code == 429
    assert verify(client, right).status_code == 429


def test_expired_code_is_rejected(client):
    """A code past its expiry no longer works."""
    signup(client)
    run_sql(
        "UPDATE email_verifications SET expires_at = ?",
        (db_time(-datetime.timedelta(minutes=1)),),
    )
    response = verify(client, latest_code(NEW))
    assert response.status_code == 400
    assert "expired" in response.get_json()["message"]


def test_resend_waits_then_replaces_the_code(client):
    """A new code needs a short wait; afterwards only the new code works."""
    signup(client)
    old = latest_code(NEW)
    assert client.post(RESEND).status_code == 429
    age_last_code()
    assert client.post(RESEND).status_code == 204
    new = latest_code(NEW)
    if new != old:
        assert verify(client, old).status_code == 400
    assert verify(client, new).status_code == 200


def test_verified_account_cannot_resend(client):
    """Seeded accounts are verified; there is nothing to resend."""
    login(client, JORDAN)
    assert client.get("/api/v1/accounts/sessions/me").get_json()["email_verified"]
    assert client.post(RESEND).status_code == 409


def test_email_change_needs_verifying_again(client):
    """A changed address gets a code and must be verified before use."""
    login(client, TAYLOR)
    response = client.post(
        "/api/v1/accounts/me/email",
        json={"email": "taylor.new@example.com", "current_password": "password123"},
    )
    assert response.status_code == 200
    assert response.get_json()["email_verified"] is False
    assert client.get("/api/v1/classes").status_code == 403
    assert verify(client, latest_code("taylor.new@example.com")).status_code == 200
    assert client.get("/api/v1/classes").status_code == 200


def test_unverified_account_can_fix_a_mistyped_email(client):
    """Changing the address while unverified sends the code to the new one."""
    signup(client, "typo@exmaple.com")
    age_last_code("typo@exmaple.com")
    response = client.post(
        "/api/v1/accounts/me/email",
        json={"email": NEW, "current_password": "longpassword"},
    )
    assert response.status_code == 200
    assert verify(client, latest_code(NEW)).status_code == 200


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
