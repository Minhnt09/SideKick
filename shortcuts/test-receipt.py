"""Test actual shortcut expressions against synthetic OCR output, without an iOS runtime."""
import re
from pathlib import Path

source = Path(__file__).with_name('receipt.cherri').read_text()
patterns = dict(re.findall(r"const (\w+) = (?:matchText|replaceText)\('([^']+)'", source))
def parse(text):
    if re.search(patterns['deny'], text) or not re.search(patterns['success'], text):
        return None
    prices = re.findall(patterns['matches'], re.sub(patterns['clean'], '', text))
    days = re.findall(patterns['day'], text)
    times = re.findall(patterns['time'], text)
    if len(prices) != 1 or len(days) != 1 or len(times) != 1:
        return None
    amount = re.sub(patterns['value'], '', re.sub(patterns['integer'], '', prices[0]))
    memo = re.search(patterns['label'], text)
    safe = memo and not re.search(patterns['sensitive'], memo[1])
    return amount, days[0], times[0], memo[1] if safe else 'Chuyển khoản'

receipt = 'Chuyển tiền thành công\n85.000 VND\n16/12/2026 10:45:08\nNội dung: Cà phê'
assert parse(receipt) == ('85000', '16/12/2026', '10:45:08', 'Cà phê')
for value in ['85,000.00 VND', '85 000 ₫', '85000 VNĐ', '85.000,00 đ']:
    assert parse(receipt.replace('85.000 VND',value))[0] == '85000'
assert parse(receipt.replace('Cà phê','STK 0123456789'))[-1] == 'Chuyển khoản'
assert parse(receipt + '\nSố dư: 1.000.000 VND')[0] == '85000'
for tail in ['OTP 123456', '12.000 VND', 'Pending', 'thất bại', 'USD', 'đang xử lý','09:51']:
    assert not parse(receipt+'\n'+tail)
for value in ['0 VND','1.000.000.000 VND','85,00,001 VND','85000 USD','']:
    assert not parse(receipt.replace('85.000 VND',value))
assert not parse(receipt.replace('thành công',''))
print('Receipt expressions passed')
