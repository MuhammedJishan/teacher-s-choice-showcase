import docx
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls

# Option 1: Set Section 2 cols to num=2, space=360
doc1 = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')
s2 = doc1.sections[2]
cols1 = s2._sectPr.xpath('./w:cols')
if cols1:
    cols1[0].set('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}num', '2')
    cols1[0].set('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}space', '360')
doc1.save('scratch/opt1_num2.docx')
print("Option 1 saved.")

# Option 2: Remove sectPr from P116 and P120
doc2 = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')
p116_sect = doc2.paragraphs[116]._p.xpath('./w:pPr/w:sectPr')
if p116_sect:
    doc2.paragraphs[116]._p.pPr.remove(p116_sect[0])
p120_sect = doc2.paragraphs[120]._p.xpath('./w:pPr/w:sectPr')
if p120_sect:
    doc2.paragraphs[120]._p.pPr.remove(p120_sect[0])
doc2.save('scratch/opt2_merged.docx')
print("Option 2 saved.")

