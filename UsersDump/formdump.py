
import os
import json
from google_auth_oauthlib.flow import InstalledAppFlow
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build

SCOPES = [
    "https://www.googleapis.com/auth/forms.responses.readonly",
    "https://www.googleapis.com/auth/forms.body.readonly"
]

FORM_ID = " "

CREDENTIALS_FILE = "credentials.json"
TOKEN_FILE = "token.json"
OUTPUT_FILE = "users_only.json"


def authenticate():
    creds = None
    if os.path.exists(TOKEN_FILE):
        try:
            creds = Credentials.from_authorized_user_file(
                TOKEN_FILE, SCOPES
            )
        except (ValueError, json.JSONDecodeError):
            creds = None
    if creds and creds.expired and creds.refresh_token:
        try:
            creds.refresh(Request())
        except Exception:
            creds = None
    if not creds or not creds.valid:
        flow = InstalledAppFlow.from_client_secrets_file(
            CREDENTIALS_FILE, SCOPES
        )
        creds = flow.run_local_server(port=0)
    with open(TOKEN_FILE, "w", encoding="utf-8") as f:
        f.write(creds.to_json())
    return creds


def get_question_titles(items):
    titles = {}
    for item in items:
        title = item.get("title", "Unknown")
        question_item = item.get("questionItem", {})
        question = question_item.get("question", {})
        if isinstance(question, dict):
            question_id = question.get("questionId")
            if question_id:
                titles[question_id] = title
        group = item.get("questionGroupItem", {})
        if isinstance(group, dict):
            for q in group.get("questions", []):
                if isinstance(q, dict):
                    question_id = q.get("questionId")
                    if question_id:
                        titles[question_id] = title
    return titles


def extract_answer(answer):
    if "textAnswers" in answer:
        values = [
            item.get("value", "")
            for item in answer["textAnswers"].get("answers", [])
        ]
        return values[0] if len(values) == 1 else values
    if "fileUploadAnswers" in answer:
        return [
            {
                "fileId": item.get("fileId"),
                "fileName": item.get("fileName"),
                "mimeType": item.get("mimeType")
            }
            for item in answer["fileUploadAnswers"].get("answers", [])
        ]
    return None


def main():
    print("Authenticating...")
    creds = authenticate()
    service = build("forms", "v1", credentials=creds)
    print("Getting form questions...")
    form = service.forms().get(
        formId=FORM_ID
    ).execute()
    question_titles = get_question_titles(
        form.get("items", [])
    )
    print("Questions found:", len(question_titles))
    print("Downloading responses...")
    responses = []
    request = service.forms().responses().list(
        formId=FORM_ID,
        pageSize=5000
    )

    while request:
        result = request.execute()
        batch = result.get("responses", [])
        responses.extend(batch)
        print("Downloaded:", len(responses))
        request = service.forms().responses().list_next(
            request, result
        )
    users = []
    for response in responses:
        user = {}
        for question_id, answer in response.get("answers", {}).items():
            title = question_titles.get(question_id, question_id)
            value = extract_answer(answer)
            if value is not None:
                user[title] = value

        users.append(user)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(
            users,
            f,
            indent=4,
            ensure_ascii=False
        )

    print("\n" + "=" * 40)
    print("𝒢𝒪𝒪𝒢𝐿𝐸 𝐹𝒪𝑅𝑀𝒮 𝒟𝒰𝑀𝒫")
    print("=" * 40)
    print("Total responses:", len(responses))
    print("User records:", len(users))
    print("Questions mapped:", len(question_titles))
    print("Saved:", OUTPUT_FILE)
    print("OAuth token:", TOKEN_FILE)
    print("=" * 40)


if __name__ == "__main__":
    main()
