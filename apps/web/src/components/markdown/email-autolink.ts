/**
 * Unwraps bare GFM email autolinks (`cuong.le@outlook.com` → plain text instead of
 * `mailto:`), while keeping explicit CommonMark `<a@b.com>` autolinks, `[text](mailto:...)`
 * links and `https://` autolinks untouched (learning-hub#210).
 *
 * Sample query tables in SQL lessons contain synthetic emails; turning them into clickable
 * `mailto:` links opens a mail client addressed to real-looking third-party addresses.
 * Pure remark plugin: tested in email-autolink.test.ts.
 */

interface Position {
  start?: { offset?: number };
  end?: { offset?: number };
}

interface MdastText {
  type: 'text';
  value: string;
  position?: Position;
}

interface MdastLink {
  type: 'link';
  url: string;
  title?: string | null;
  children: MdastNode[];
  position?: Position;
}

type MdastNode = MdastText | MdastLink | { type: string; children?: MdastNode[] };

function isBareEmailAutolink(node: MdastNode): node is MdastLink {
  if (node.type !== 'link') return false;
  const link = node as MdastLink;
  if (link.title != null || !link.url.startsWith('mailto:')) return false;
  if (link.children.length !== 1 || link.children[0].type !== 'text') return false;
  const text = link.children[0] as MdastText;
  if (link.url !== `mailto:${text.value}`) return false;

  // CommonMark `<a@b.com>` spans `<` and `>` (length = text.length + 2); GFM bare email
  // autolinks have exact same start/end offsets as their single text child.
  const start = link.position?.start?.offset;
  const end = link.position?.end?.offset;
  if (typeof start === 'number' && typeof end === 'number') {
    return end - start === text.value.length;
  }
  return false;
}

/** remark plugin: place after `remarkGfm` in Markdown.tsx. */
export function remarkNoEmailAutolinks() {
  return (tree: MdastNode) => {
    function visit(node: MdastNode): void {
      if (!('children' in node) || !node.children) return;
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        if (isBareEmailAutolink(child)) {
          node.children[i] = child.children[0];
        } else {
          visit(child);
        }
      }
    }
    visit(tree);
  };
}
