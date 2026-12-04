/*
    Authenticator secret for the Administrator.
    Safe to run again: each change is skipped when it is already there.
*/
IF COL_LENGTH('dbo.Users', 'authenticatorSecret') IS NULL
    ALTER TABLE dbo.Users ADD authenticatorSecret nvarchar(128) NULL;

IF COL_LENGTH('dbo.Users', 'authenticatorConfirmed') IS NULL
    ALTER TABLE dbo.Users ADD authenticatorConfirmed bit NOT NULL
        CONSTRAINT DF_Users_AuthenticatorConfirmed DEFAULT 0;
