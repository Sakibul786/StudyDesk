# StudyDesk

Open **StudyDesk_Bangla.html** locally in your browser for the complete Bengali walkthrough with copyable code. The guide uses Windows Command Prompt in VS Code.

## First run

1. Install Python 3.12, Node 24, PostgreSQL 16 and Git. Create the studydesk database owned by desk_user using step 2 of the guide.
2. From the project root run the commands below. Copy the generated secret into backend/.env as SECRET_KEY, and set DB_PASSWORD to the password of desk_user.

```bat
py -3.12 -m venv .venv
.venv\Scripts\activate.bat
cd backend
python -m pip install -r requirements.txt
copy .env.example .env
python -c "import secrets; print(secrets.token_hex(40))"
```

3. Save .env and start Django in the same terminal.

```bat
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

4. In another terminal from the project root run the frontend.

```bat
cd frontend
npm ci
npm run dev
```

Visit http://127.0.0.1:5173/register for a normal account. Sign out and sign in with your superuser to open /admin on the React server. No default credentials are included.

## Checks

Run python manage.py test in backend with a local PostgreSQL role allowed to create the test database. Run npm run build in frontend. Vite proxies /api/ during development only.

## Scope

Local teaching project. DEBUG is enabled. Refresh tokens in sessionStorage are accessible to JavaScript. Logout blacklists the refresh token and clears local tokens. Issued access tokens can live up to five minutes. Never commit .env.
