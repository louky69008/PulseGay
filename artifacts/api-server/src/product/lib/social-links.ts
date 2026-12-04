export function socialHref(label: string, handle: string): string {
  const name = handle.replace(/^@/, "");
  switch (label) {
    case "X":
      return `https://x.com/${name}`;
    case "Snapchat":
      return `https://www.snapchat.com/add/${name}`;
    case "Instagram":
      return `https://www.instagram.com/${name}/`;
    case "Facebook":
      return `https://www.facebook.com/${name}/`;
    default:
      return "#";
  }
}
