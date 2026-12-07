# Insurance Claims Management System

A web-based insurance claims management application built with ASP.NET Core Web API, React, Vite, and SQL Server.

## Prerequisites

- .NET SDK
- Node.js and npm
- SQL Server, with the InsuranceClaims database
- Visual Studio Code or another code editor

## Running the Backend

1. Open a terminal at the repository root.
2. Navigate to the backend project:

   ```powershell
   cd backend/InsuranceClaims
   ```

3. Start the API:

   ```powershell
   dotnet run --launch-profile https
   ```

The backend runs at `https://localhost:7113`.

The connection string name is InsuranceClaims. On this PC it is in `backend/InsuranceClaims/appsettings.Development.json`. That file is not committed.

## Running the Frontend

Open a second terminal at the repository root.

1. Navigate to the frontend:

   ```powershell
   cd insurance-claim-frontend
   ```

2. Install dependencies (first run only):

   ```powershell
   npm install
   ```

3. Start the frontend:

   ```powershell
   npm run dev
   ```

4. Open the local URL displayed in the terminal, usually `http://localhost:5173`.

## API Configuration

The frontend uses `import.meta.env.VITE_API_URL || '/api'`.

Vite proxies API requests to `https://localhost:7113`.

## Main Features

- User login and authentication
- Claims dashboard
- Employee management
- Policyholder management
- Branch management
- Adjuster management
- Public claim status lookup

## Notes

- Start the backend before testing features that require API access.
- Do not commit local database credentials or private configuration files.
- Public claim lookup uses the backend API and database.
