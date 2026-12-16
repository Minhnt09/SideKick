# SideKick Receipt

iOS 27+ with Shortcuts Storage. This is an independent image share action for outgoing VND transfers. Never install it over a notification automation.

1. In Chi tiêu → Hộp thư, choose Chia sẻ biên lai từ iPhone. Download the signed file and add it in Files.
2. Create a two-minute pairing code, copy it, run SideKick Receipt directly without an image and paste the code. The dedicated 90-day key can be revoked in this same panel.
3. Share one completed transfer image. Check the sending bank, amount, Vietnam date and time, and memo before agreeing. Cancel if the memo contains sensitive information. The device sends only these fields and the key. The server does not accept a raw image. Open Hộp thư to review the pending expense.
4. If a notification already arrived, an exact bank/amount/time match creates no second item. Similar entries within two minutes remain reviewable. Check the ledger before explicitly confirming a separate payment of the same amount on the same day.

## Development

Run `python3 shortcuts/test-receipt.py` for OCR text fixtures. From an empty build directory run `python3 /path/to/shortcuts/build-receipt.py` with CHERRI pointing to Cherri 2.4.0 and SIDEKICK_SUPABASE_PUBLISHABLE_KEY set to the project's public client key. Sign the resulting clean template with Apple Shortcuts or HubSign. Verify the signed payload against the compiled action list before replacing public/SideKick-Receipt.shortcut. Do not upload paired shortcuts. SQL checks are in supabase/verification/receipts.sql and run inside a rolled-back transaction on local Supabase.

## Physical acceptance

Verify import, manual pairing, the iOS image share action, OCR with a redacted example, cancel before sending, retry with no network and review on another device. Test notification-first and receipt-first with the same transfer. No payment is required to test with a sample image. Never share real banking data in bug reports.
