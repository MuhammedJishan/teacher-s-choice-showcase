import docx
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

def test_insert():
    doc = docx.Document('scratch/test_table4_output.docx')
    p22 = doc.paragraphs[22]
    
    new_p = OxmlElement('w:p')
    p22._p.addnext(new_p)
    new_para = docx.text.paragraph.Paragraph(new_p, p22._parent)
    new_para.style = 'Normal'
    new_para.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    new_para.paragraph_format.space_before = Pt(0)
    new_para.paragraph_format.space_after = Pt(4)
    new_para.paragraph_format.line_spacing = 1.05
    
    r = new_para.add_run("Test inserted paragraph detailing literature.")
    r.font.name = "Times New Roman"
    r.font.size = Pt(9.0)
    
    doc.save('scratch/test_insert_output.docx')
    
    doc_check = docx.Document('scratch/test_insert_output.docx')
    print("New paragraph text:", doc_check.paragraphs[23].text)
    print("P22 text:", doc_check.paragraphs[22].text[:50])
    print("P24 text:", doc_check.paragraphs[24].text[:50])
    print("Total paragraphs before:", len(doc.paragraphs), "after:", len(doc_check.paragraphs))

test_insert()

