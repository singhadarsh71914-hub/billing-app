# Billing App - Pre-Release Testing Checklist

This guide outlines a manual end-to-end testing checklist to ensure the production build operates correctly before delivering it to the client.

## 1. Fresh Install & Environment Reset
To simulate a brand new client installation, you must first clear out any development data.

- [ ] Close the app if it is running.
- [ ] Open File Explorer and navigate to `%APPDATA%` (e.g., `C:\Users\<YourUser>\AppData\Roaming`).
- [ ] Find and **delete** the folder named `billing-app`.
- [ ] Install the app using the newly generated installer: `release\BillingApp Setup 1.0.0.exe`.
- [ ] Launch the app from the Start Menu or Desktop shortcut.
- [ ] **Verify:** The app opens correctly without crashing, starting with a fresh state. 
- [ ] **Verify:** Open `%APPDATA%\billing-app` and confirm `logs` and `backups` folders were automatically created, and `billing.db` exists in the root of that folder. *(Note: The database is stored as a file in the root `userData` directory, not in a separate `db/` folder, which is the correct behaviour).*

## 2. Basic Shop Configuration
- [ ] Go to the **Settings** page.
- [ ] Enter mock shop details (Name, Address, Phone, GST).
- [ ] Save the settings.

## 3. Creating & Saving a Bill
- [ ] Go to the **Billing** (or Home) page.
- [ ] Add a few mock items with quantities and rates.
- [ ] Click "Save & Print" (or just Save).
- [ ] **Verify:** The bill saves successfully and is assigned the correct Bill Number (e.g., `1` or `INV-001`).

## 4. Cancelled Print Verification
- [ ] Create another bill.
- [ ] Click "Save & Print".
- [ ] When the native OS print dialog appears, click **Cancel**.
- [ ] **Verify:** The bill was still saved to the database. You can check this by going to the History/Summary page and confirming the new bill appears there, ensuring no data loss occurs when a print is aborted.

## 5. Print Layout Testing (Thermal, A5, A4)
To ensure the print CSS works across all formats without overflow or cut-off text:
- [ ] Go to Settings and set Print Layout to **Thermal (80mm)**.
- [ ] Go to History, select a bill, and click **Print**. In the Print Preview window, verify the receipt looks like a continuous roll receipt with no text cut off on the right.
- [ ] Go to Settings and set Print Layout to **A5**.
- [ ] Reprint the same bill. Verify it uses the professional A5 invoice style and occupies half of an A4 page width.
- [ ] Go to Settings and set Print Layout to **A4**.
- [ ] Reprint the bill. Verify the formal full-page design is used and fills the page width properly.

## 6. Reprint Data Fidelity (Snapshot Verification)
- [ ] Go back to **Settings** and significantly change the Shop Name and Address.
- [ ] Save the new settings.
- [ ] Go to History and **Reprint** the old bill you created in step 3 or 4.
- [ ] **Verify:** The printed bill still displays the **old** Shop Name and Address that were active at the time the bill was created. It should *not* show the newly updated shop settings.

## 7. Auto-Backup Verification
- [ ] Close the app.
- [ ] Launch the app again.
- [ ] Open `%APPDATA%\billing-app\backups`.
- [ ] **Verify:** A new SQLite database backup file was automatically created upon launch.

---
**Note on Production Database Path:**
The production app correctly uses `app.getPath('userData')` to resolve its database path (resulting in `%APPDATA%\billing-app\billing.db` on Windows). This avoids the common Electron pitfall where apps try to write to their installation directory in `Program Files` (which fails due to permission issues).
