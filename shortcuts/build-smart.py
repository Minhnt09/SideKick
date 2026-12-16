"""Build an notification automation with Cherri, for signing before distribution."""
from pathlib import Path
import sys, os, plistlib, re, subprocess, tempfile

key = os.environ['SIDEKICK_SUPABASE_PUBLISHABLE_KEY']
assert re.fullmatch(r'sb_publishable_[\w-]+',key)
source = Path(__file__).with_name('tcb-smart.cherri').read_text()
bank = sys.argv[1] if len(sys.argv)>1 else 'TCB'
assert bank in ('TCB', 'MB')
if bank == 'MB':
    source = source.replace('Techcombank','MB Bank').replace('TCB Smart','MB Smart').replace('SMART','MBSMART')
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp)/'tcb-smart.cherri'
    path.write_text(source.replace('PUBLICKEY',key))
    subprocess.run([os.environ.get('CHERRI','cherri'),str(path),'--skip-sign'],check=True)
    definition = plistlib.loads((path.parent/f'SideKick {bank} Smart_unsigned.shortcut').read_bytes())
# Cherri 2.4.0 doubles regex escapes when exporting constants. Restore the
# literal patterns before signing and check that every named action was found.
patterns = dict(re.findall(r"const (\w+) = (?:matchText|replaceText)\('([^']+)'", source))
for action in definition['WFWorkflowActions']:
    params = action.get('WFWorkflowActionParameters', {})
    for field in ('WFMatchTextPattern', 'WFReplaceTextFind'):
        if field in params:
            params[field] = patterns.pop(params['CustomOutputName'])
assert not patterns
definition['WFWorkflowTypes'] = ['WFWorkflowTypeShowInSearch']
definition['WFWorkflowInputContentItemClasses'] = ['WFStringContentItem']
Path(f'SideKick {bank} Smart.shortcut').write_bytes(plistlib.dumps(definition,sort_keys=False).replace(b'\t', b'').replace(b'>\n<', b'><'))
