import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

print("P115 text:", repr(doc.paragraphs[115].text))
print("P116 text:", repr(doc.paragraphs[116].text))
print("P116 sectPr:", bool(doc.paragraphs[116]._p.xpath('./w:pPr/w:sectPr')))
print("P117 text:", repr(doc.paragraphs[117].text))
print("P118 text:", repr(doc.paragraphs[118].text))
print("P119 text:", repr(doc.paragraphs[119].text))
print("P120 text:", repr(doc.paragraphs[120].text))
print("P120 sectPr:", bool(doc.paragraphs[120]._p.xpath('./w:pPr/w:sectPr')))
print("P121 text:", repr(doc.paragraphs[121].text))

