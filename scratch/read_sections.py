with open('scratch/all_paragraphs.txt', 'r', encoding='utf-8') as f:
    text = f.read()

# Let's inspect sections:
# Section I: Introduction
# Section II: Related Work
# Section III: Architecture
# Section IV: Simulation Mathematics
# Section V: Experimental Evaluation
# Section VI: Conclusion

paragraphs = text.split('\n\n--- ')
print(f"Total split sections: {len(paragraphs)}")

# Let's write a script to search for specific sections and paragraphs

