from pathlib import Path

p = Path(__file__).resolve().parents[1] / "app" / "pulse.tsx"
text = p.read_text(encoding="utf-8")
print("lines", text.count("\n") + 1)
for i, line in enumerate(text.splitlines(), 1):
    stripped = line.strip()
    interesting = (
        'tab === "' in stripped
        or "applyId &&" in stripped
        or "selectedChat || selectedMatch" in stripped
        or "reportTarget &&" in stripped
        or "selectedProfile &&" in stripped
        or stripped == "export { PulseApp };"
        or stripped.startswith("{tab ===")
    )
    if interesting:
        print(f"{i}: {stripped[:100]}")
