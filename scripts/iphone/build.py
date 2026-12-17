"""Build public, unsigned iOS 27 templates with Cherri v2.4.0. No signing service."""
import json
import pathlib
import plistlib
import re
import subprocess
import sys
import tempfile

root = pathlib.Path(__file__).resolve().parent
compiler = pathlib.Path(sys.argv[1]).resolve()
out = pathlib.Path(sys.argv[2]).resolve()
out.mkdir(parents=True,exist_ok=True)
base = 'https://sidekick-vn.vercel.app'
config = json.loads((root.parent.parent/'public/account-config.json').read_text())
key = config['publishableKey']
if not config['apiProxy'] or not re.fullmatch('sb_publishable_[a-zA-Z0-9_-]+',key):
    raise ValueError('Expected public proxy configuration')
template = (root/'SideKick.cherri').read_text()
for bank in ['VCB','TCB','MB','BIDV','ACB','OTHER','Auto']:
    if bank=='Auto': template=(root/'Auto.cherri').read_text()
    name = 'SideKick '+bank
    with tempfile.TemporaryDirectory() as folder:
        source = pathlib.Path(folder)/'src.cherri'
        source.write_text(template.replace('BANKID',bank).replace('PUBLICKEY',key))
        subprocess.run([compiler,source.name,'--skip-sign','--derive-uuids'],cwd=folder,check=True)
        raw = (source.parent/(name+'_unsigned.shortcut')).read_bytes()
    obj=plistlib.loads(raw)
    actions=obj['WFWorkflowActions']
    def params(suffix):
        return [a['WFWorkflowActionParameters'] for a in actions if a['WFWorkflowActionIdentifier']=='is.workflow.actions.'+suffix]
    calls=params('downloadurl')
    assert [a['WFURL'] for a in calls]==[base+'/api/supabase/rest/v1/rpc/capture_'+i for i in (['verify','exchange','verify','event'] if bank=='Auto' else ['exchange','verify','receive'])]
    for action,fields in zip(calls[-3:],[{'bank_code','pair_code'},{'bank_code','device_key'},{'device_key','signed_vnd','local_time'}]):
        if bank=='Auto' and 'local_time' in fields: fields.update(['source_app','bank_time','event_id','hint'])
        assert action['WFHTTPMethod']=='POST'
        items=action['WFJSONValues']['Value']['WFDictionaryFieldValueItems']
        assert {i['WFKey']['Value']['string'] for i in items}==fields
        assert 'VariableName\x27: \x27raw' not in str(items) or 'pair_code' in fields
    patterns=[re.compile(a['WFMatchTextPattern']) for a in params('text.match')]
    if bank=='Auto':
        connected,pair,secret,success,app,stamp,deny,amount,title_body,valid,known,accepted=patterns
        assert connected.pattern == accepted.pattern == success.pattern
        assert {i['WFKey']['Value']['string'] for i in calls[0]['WFJSONValues']['Value']['WFDictionaryFieldValueItems']} == {'bank_code','device_key'}
        for label in ['MB Bank','Techcombank','VCB Digibank','BIDV','ACB ONE']:
            assert app.match('App: '+label+'\nTitle: GD\nBody: GD').group(1)==label
            assert app.match('App:'+label+'\nBody:GD').group(1)==label
        assert not app.match('App:Fake\nBody:MB Bank')
        assert stamp.search('VND 14/12/26 15:22 |SD').group(1)=='14/12/26 15:22'
        assert success.fullmatch('true')
        assert len(params('repeat.each')) == 2
        assert params('text.replace')[-1].get('WFReplaceTextRegularExpression') in (None,False,0)
        assert len(params('text.split'))==2
        assert [x['WFTextCustomSeparator'] for x in params('text.split')]==[';','|']
    else: pair,secret,deny,amount,valid=patterns
    replacements=params('text.replace')
    replace=re.compile(replacements[-2 if bank=='Auto' else 0]['WFReplaceTextFind'])
    assert pair.fullmatch('SK-'+bank.upper()+'-'+'1'*32) and secret.fullmatch('"'+'a'*64+'"')
    def parse(text):
        if deny.search(text): return None
        if bank=='Auto':
            for r in replacements[:4]:
                text=re.sub(r['WFReplaceTextFind'], r['WFReplaceTextReplace'], text)
        hits=amount.findall(text)
        if bank=='Auto' and len(hits)==2 and title_body.search(text) and replace.sub('',hits[0])==replace.sub('',hits[1]):
            hits=hits[:1]
        if deny.search(text) or len(hits)!=1:
            return None
        value=replace.sub('',hits[0])
        return value if valid.fullmatch(value) else None
    assert parse('GD -85.000 VND SD 2.000.000 VND')=='-85000'
    assert parse('TK + 1,200,000 VND')=='+1200000'
    if bank=='Auto':
        assert parse('App:VCB\nBody:Ghi có 500.000 VNĐ')=='+500000'
        assert parse('App:MB Bank\nBody:TK giảm 50,000 VND')=='-50000'
        assert parse('App:Techcombank\nTitle: − VND 20,000\nBody: -20.000 VND')=='-20000'
        assert parse('App:Techcombank\nTitle: - VND 20,000\nBody: +20.000 VND') is None
        assert parse('App:VCB\nBody:CVV 000 Ghi nợ 500.000 VNĐ') is None
        assert known.findall('HIGHLANDS')==['HIGHLANDS']
        tcb='App: Techcombank\r\nTitle: {}\r\nBody: Tài khoản: 0000\nSố dư: VND 1,234,567\nA chuyen tien'
        for title,expected in [('- VND 20,000','-20000'),('+ VND 5,000','+5000'),('Ưu đãi 50%',None),('- VND 20,00',None),('',None)]:
            sample=tcb.format(title)
            assert app.match(sample).group(1)=='Techcombank'
            assert parse(sample)==expected,title
        for extra in [' OTP',' +200 VND',' thất bại']:
            assert parse(tcb.format('- VND 20,000')+extra) is None
        assert parse('App: MB Bank\nTitle: GD\nBody: GD: -5,000VND')=='-5000'
        assert parse('App: VCB Digibank\nTitle: \nBody: +10.000 VND')=='+10000'
        assert parse('App:MB Bank\nBody:TK xxx|GD: -5,000VND 14/12/26 15:22 |SD: 123,456VND|ND: test')=='-5000'
        assert parse('App:MB Bank\nBody:GD: +10,000VND|SD: 987,654VND')=='+10000'
    for test in ['OTP 123 -12 VND','SD +15 VND','GD -45 VND +20 VND','-85.50 VND','-20 USD','-0 VND','-1000000000 VND','thất bại -500 VND','-500 VND đang xử lý']:
        assert parse(test) is None,test
    if bank=='Auto':
        # Cherri emits JSON dictionaries in arbitrary order. Make the reviewed build reproducible.
        for call in calls:
            fields=call['WFJSONValues']['Value']['WFDictionaryFieldValueItems']
            fields.sort(key=lambda field: field['WFKey']['Value']['string'])
        raw=plistlib.dumps(obj,fmt=plistlib.FMT_XML)
        assert plistlib.loads(raw)==obj
    (out/(name+'.shortcut')).write_bytes(raw)
    print(name,'verified',len(actions),'actions')
