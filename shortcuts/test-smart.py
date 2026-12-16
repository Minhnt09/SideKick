"""Exercise the notification expressions without a device or any banking data."""
import re
from pathlib import Path

source = Path(__file__).with_name('tcb-smart.cherri').read_text()
patterns = dict(re.findall(r"const (\w+) = (?:matchText|replaceText)\('([^']+)'", source))

def parse(body):
    if re.search(patterns['reject'], body):
        return None
    cleaned = re.sub(patterns['cleaned'], '', body)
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
print('TCB Smart expressions passed')
