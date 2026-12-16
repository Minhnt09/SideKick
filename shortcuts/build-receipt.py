"""Build an image-only iOS share action with Cherri, for signing before distribution."""
from pathlib import Path
import os, plistlib, re, subprocess, tempfile

key = os.environ['SIDEKICK_SUPABASE_PUBLISHABLE_KEY']
assert re.fullmatch(r'sb_publishable_[\w-]+',key)
source = Path(__file__).with_name('receipt.cherri').read_text()
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp)/'receipt.cherri'
    path.write_text(source.replace('PUBLICKEY',key))
    subprocess.run([os.environ.get('CHERRI','cherri'),str(path),'--skip-sign'],check=True)
    definition = plistlib.loads((path.parent/'SideKick Receipt_unsigned.shortcut').read_bytes())
definition['WFWorkflowTypes'] = ['ActionExtension','WFWorkflowTypeShowInSearch']
definition['WFWorkflowInputContentItemClasses'] = ['WFImageContentItem']
Path('SideKick Receipt.shortcut').write_bytes(plistlib.dumps(definition,sort_keys=False).replace(b'\t', b'').replace(b'>\n<', b'><'))
