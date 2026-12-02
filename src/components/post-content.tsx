import sanitizeHtml from "sanitize-html";

interface PostContentProps {
  html: string;
}

export const sanitizePostHtml = (html: string): string =>
  sanitizeHtml(html, {
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags,
      "img",
      "iframe",
      "figure",
      "figcaption",
      "font",
    ],
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      "*": ["class", "style"],
      a: ["href", "name", "target", "rel", "class", "style"],
      img: ["src", "alt", "width", "height", "class", "style"],
      iframe: [
        "src",
        "title",
        "width",
        "height",
        "frameborder",
        "allow",
        "allowfullscreen",
        "loading",
        "sandbox",
        "class",
        "style",
      ],
      font: ["size", "color", "face", "class", "style"],
    },
    allowedStyles: {
      "*": {
        color: [/^(?:#[\da-f]{3,8}|[a-z]+|rgba?\([\d., %]+\))$/i],
        "background-color": [/^(?:#[\da-f]{3,8}|[a-z]+|rgba?\([\d., %]+\))$/i],
        "text-align": [/^(left|center|right|justify)$/],
        "font-size": [
          /^(?:\d+(?:\.\d+)?(?:px|em|rem|%)|(?:xx?-)?(?:small|large)|medium)$/,
        ],
      },
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: {
      img: ["http", "https"],
    },
    allowProtocolRelative: false,
    transformTags: {
      a: sanitizeHtml.simpleTransform(
        "a",
        { rel: "noopener noreferrer" },
        true,
      ),
      iframe: (tagName, attributes) =>
        /^https:\/\//i.test(attributes.src ?? "")
          ? {
              tagName,
              attribs: {
                ...attributes,
                loading: "lazy",
                sandbox: "allow-scripts allow-presentation",
              },
            }
          : { tagName: "span", attribs: {} },
    },
  });

export const PostContent = ({ html }: PostContentProps) => (
  <div
    className="post-content box-border min-h-[calc(100dvh-424px)] overflow-hidden border-y-2 border-dotted border-border py-[30px] text-sm lg:mb-[30px]"
    dangerouslySetInnerHTML={{ __html: sanitizePostHtml(html) }}
  />
);
