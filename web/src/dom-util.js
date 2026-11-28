// Kleine Hilfe zum Bauen von DOM-Knoten ohne innerHTML (Text bleibt Text).
export const el = (tag, props = {}, ...children) => {
  const {attrs, ...rest} = props;
  const node = Object.assign(document.createElement(tag), rest);
  if (attrs) for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
};
