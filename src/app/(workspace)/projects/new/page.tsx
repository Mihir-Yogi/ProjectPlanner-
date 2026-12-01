import Link from "next/link";
import { CaptureExperience } from "@/app/projects/new/capture-experience";
import styles from "@/app/projects/new/page.module.css";

export default function QuickIdeaCapturePage() {
  return (
    <div className={styles.content}>
      <Link className={styles.backLink} href="/">
        Back to Dashboard
      </Link>
      <CaptureExperience />
    </div>
  );
}
