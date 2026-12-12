import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

for t_num, t_idx in [(1, 1), (2, 2)]:
    t_elem = doc.tables[t_idx]._tbl
    parent = t_elem.getparent()
    children = list(parent)
    idx = children.index(t_elem)
    print(f"\n--- TABLE {t_num} (elem index {idx}) ---")
    for i in range(max(0, idx-3), min(len(children), idx+4)):
        elem = children[i]
        tag = elem.tag.split('}')[-1]
        text = ''
        if tag == 'p':
            p = docx.text.paragraph.Paragraph(elem, doc)
            text = p.text
        elif tag == 'tbl':
            text = f"[TABLE with {len(elem.xpath('./w:tr'))} rows]"
        print(f"  Pos {i}: <{tag}> {repr(text)}")

