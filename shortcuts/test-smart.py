"""Exercise the notification expressions without a device or any banking data."""
import re
from pathlib import Path

source = Path(__file__).with_name('tcb-smart.cherri').read_text()
patterns = dict(re.findall(r"const (\w+) = (?:matchText|replaceText)\('([^']+)'", source))

def parse(body):
    if re.search(patterns['reject'], body):
        return None
    cleaned = re.sub(patterns['cleaned'], '', body)
    cleaned = re.sub(patterns['debit'], ' -', cleaned)
    cleaned = re.sub(patterns['credit'], ' +', cleaned)
    cleaned = re.sub(patterns['normalized'], r' \1VND ', cleaned)
    amounts = re.findall(patterns['amounts'], cleaned)
    if len(amounts) != 1:
        return None
    amount = re.sub(patterns['amount'], '-', re.sub(patterns['stripped'], '', amounts[0]))
    labels = re.findall(patterns['known'], body)
    hint = labels[0] if len(labels)==1 else 'unknown'
    return amount, 'internal' if re.search(patterns['risky'], body) else hint

assert parse('GD: -15,000VND | SD: 100,000 VND | ND: CA PHE') == ('-15000','CA PHE')
assert parse('−VND 80,000 GrabFood') == ('-80000','GrabFood')
assert parse('-100.000 đ chuyển nội bộ ăn trưa') == ('-100000','internal')
assert parse('GD -5000 VND') == ('-5000','unknown')
assert parse('+5000 VND') == ('+5000','unknown')
assert parse('-40000VND evn shopee') == ('-40000','unknown')
for invalid in ['OTP -5000VND', 'pending -10000 VND', '-5000 VND +8000 VND', 'SD: -90000 VND','-1000000000 VND','-1,000,000,000 VND','-100 USD']:
    assert parse(invalid) is None, invalid
assert parse('Ghi nợ: 25,000 VND GrabFood') == ('-25000','GrabFood')
assert parse('Tài khoản giảm 20.000đ SD: 130,000 VND') == ('-20000','unknown')
assert parse('Tài khoản tăng 20.000 VNĐ') == ('+20000','unknown')
assert parse('Ghi có: VND 80,000') == ('+80000','unknown')
assert parse('MB Bank GD: VND -15,000; ND ca phe') == ('-15000','ca phe')
assert parse('Đã chuyển 20.000đ; Nhận được 80.000đ') is None
assert parse('Số dư khả dụng: -50000 VND') is None
print('TCB and MB Smart expressions passed')
