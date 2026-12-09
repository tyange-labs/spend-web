import MarkdownIt from "markdown-it";

// 평가 본문(마크다운)을 HTML로. html 옵션을 꺼서 본문에 섞인 태그는 글자 그대로 보이게 한다(스크립트 주입 방지).
const md = new MarkdownIt({ html: false, linkify: true, breaks: true });
export const renderMarkdown = (src: string): string => md.render(src);
