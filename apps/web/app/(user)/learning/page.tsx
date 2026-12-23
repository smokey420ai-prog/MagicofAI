import LearningClient from "@/components/LearningClient";

export const metadata = { title: "Learning Companions — Magic of AI Multiverse" };

/** Learning Companions (V4 §14) — lessons, quizzes, spaced review, progress. */
export default function LearningPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎓 Learning Companions</h1>
        <p className="page-sub">Tutors &amp; courses that adapt to you — included on Starter</p>
      </div>
      <LearningClient />
    </div>
  );
}
