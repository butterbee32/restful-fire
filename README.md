# Restful Fire

Car parking management system for the RESTful practical.

## Stack

- Backend: Node.js + Express
- Database: PostgreSQL
- Auth: JWT
- API docs: Swagger UI
- Frontend: React + Vite

## No Docker

This project is intentionally set up without Docker. Use a local PostgreSQL installation and the SQL schema file in `server/sql/schema.sql`.

## Project Structure

- `server/` API, database access, Swagger docs
- `client/` React UI

## Setup

1. Create a PostgreSQL database.
2. Run `server/sql/schema.sql` against that database.
3. Copy `server/.env.example` to `server/.env` and fill in your values.
4. Copy `client/.env.example` to `client/.env` and set the API URL.
5. Install dependencies with `npm install` from the repo root.
6. Start the backend and frontend in two terminals:
   - `npm run dev:server`
   - `npm run dev:client`

## Default Roles

- `admin`
- `parking_attendant`
- `user`

The signup form lets you choose a role for the practical demo.

