/*
    Adds the mobile-money phone number to Payments.
    paymentMethod stays the method. The phone can be empty for other methods.
    Safe to run again.
*/
SET NOCOUNT ON;

IF COL_LENGTH('dbo.Payments', 'phone') IS NULL
    ALTER TABLE dbo.Payments ADD phone nvarchar(50) NULL;

PRINT 'Payment phone column ready.';