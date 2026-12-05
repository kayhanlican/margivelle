"""Tests for Contact Support."""

import smtplib

import pytest
from conftest import JORDAN, login, query_one

import margivelle

SUPPORT = "/api/v1/support"
MESSAGE = {"subject": "Can't find my class", "message": "Where did Algebra I go?"}


def send(client, **fields):
    """POST a support request as a visitor (name and email given)."""
    body = {"name": "Visitor", "email": "visitor@example.com", **MESSAGE, **fields}
    return client.post(SUPPORT, json=body)


def last_email():
    """Return the last captured email."""
    return margivelle.mail.SENT_EMAILS[-1]


def test_info_shows_support_address(client):
    """Anyone can read the support address; logged-in users also get theirs."""
    info = client.get(SUPPORT).get_json()
    assert info == {"email": "support@margivelle.com", "user": None}
    login(client, JORDAN)
    assert client.get(SUPPORT).get_json()["user"] == {
        "fullname": "Jordan Lee",
        "email": JORDAN,
    }


def test_visitor_request_is_emailed_to_support(client):
    """The message goes to support, and replies go to the visitor."""
    assert send(client).status_code == 204
    sent = last_email()
    assert sent["to"] == "support@margivelle.com"
    assert sent["subject"] == "[Support] Can't find my class"
    assert sent["reply_to"] == "visitor@example.com"
    assert "Visitor <visitor@example.com>" in sent["body"]
    assert "not logged in" in sent["body"]
    assert query_one("SELECT COUNT(*) FROM support_requests")[0] == 1


def test_logged_in_request_uses_the_account(client):
    """A logged-in user sends as their account, whatever the form says."""
    login(client, JORDAN)
    response = client.post(SUPPORT, json={**MESSAGE, "email": "other@example.com"})
    assert response.status_code == 204
    sent = last_email()
    assert sent["reply_to"] == JORDAN
    assert "teacher account #1" in sent["body"]


def test_pending_signup_can_ask_for_help(client):
    """Someone waiting for their signup code can still contact support."""
    client.post(
        "/api/v1/accounts",
        json={
            "fullname": "Stuck",
            "email": "stuck@example.com",
            "password": "longpassword",
        },
    )
    # Not logged in yet, so they give a name and email like any visitor.
    assert send(client, email="stuck@example.com").status_code == 204
    assert "not logged in" in last_email()["body"]


def test_unverified_new_address_can_ask_for_help(client):
    """An account confirming a changed address can still contact support."""
    login(client, JORDAN)
    client.post(
        "/api/v1/accounts/me/email",
        json={"email": "jordan.new@example.com", "current_password": "password123"},
    )
    assert client.post(SUPPORT, json=MESSAGE).status_code == 204
    assert "email not verified yet" in last_email()["body"]


@pytest.mark.parametrize(
    "fields",
    [
        {"name": ""},
        {"email": "not-an-email"},
        {"message": "   "},
        {"subject": "x" * 201},
    ],
)
def test_invalid_requests_are_rejected(client, fields):
    """Each field is checked, and nothing is sent or stored."""
    assert send(client, **fields).status_code == 400
    assert margivelle.mail.SENT_EMAILS == []
    assert query_one("SELECT COUNT(*) FROM support_requests")[0] == 0


def test_honeypot_is_accepted_but_not_sent(client):
    """A filled-in hidden field looks successful to a bot but sends nothing."""
    assert send(client, website="http://spam.example").status_code == 204
    assert margivelle.mail.SENT_EMAILS == []
    assert query_one("SELECT COUNT(*) FROM support_requests")[0] == 0


def test_limit_per_sender(client):
    """A fourth message from one address within an hour is refused."""
    for _ in range(3):
        assert send(client).status_code == 204
    response = send(client)
    assert response.status_code == 429
    assert "support@margivelle.com" in response.get_json()["message"]


def test_limit_in_total(client, monkeypatch):
    """The form has an hourly limit across all senders."""
    monkeypatch.setitem(margivelle.app.config, "SUPPORT_MAX_PER_HOUR", 2)
    assert send(client, email="a@example.com").status_code == 204
    assert send(client, email="b@example.com").status_code == 204
    assert send(client, email="c@example.com").status_code == 429


def test_mail_failure_points_to_the_address(client, monkeypatch):
    """If sending fails, the user is told to email support directly."""

    def fail(*_args, **_kwargs):
        raise smtplib.SMTPException("down")

    monkeypatch.setattr(margivelle.mail, "send_email", fail)
    response = send(client)
    assert response.status_code == 502
    assert "support@margivelle.com" in response.get_json()["message"]
    # A failed attempt does not count against the sender's limit.
    assert query_one("SELECT COUNT(*) FROM support_requests")[0] == 0
