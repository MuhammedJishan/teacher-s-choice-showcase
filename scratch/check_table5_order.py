import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

t5 = doc.tables[5]._tbl
parent = t5.getparent()
children = list(parent)
idx = children.index(t5)

print(f"Table 5 element index in body: {idx}")
for i in range(max(0, idx-4), min(len(children), idx+5)):
    elem = children[i]
    tag = elem.tag.split('}')[-1]
    text = ''
    if tag == 'p':
        p = docx.text.paragraph.Paragraph(elem, doc)
        text = p.text
    elif tag == 'tbl':
        text = f"[TABLE with {len(elem.xpath('./w:tr'))} rows]"
    print(f"  Pos {i}: <{tag}> {repr(text)}")

