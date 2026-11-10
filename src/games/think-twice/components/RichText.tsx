import styles from "./RichText.module.css";

interface Props {
  html: string;
  className?: string;
}

/** Renders the trusted HTML from a puzzle file (question, explanation, walkthrough). */
export default function RichText({ html, className }: Props) {
  return <div className={[styles.rich, className].filter(Boolean).join(" ")} dangerouslySetInnerHTML={{ __html: html }} />;
}
