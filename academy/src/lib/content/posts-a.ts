import type { Post } from "./blog-types";

const A = "cognicsa-academy-team";
const D = "2026-12-05";

export const postsA: Post[] = [
  {
    slug: "what-is-artificial-intelligence",
    metaTitle: "What Is Artificial Intelligence? A Practical Guide",
    title: "What Is Artificial Intelligence? A Practical Explanation for Students",
    description: "A clear, jargon-light explanation of artificial intelligence: what it is, how it learns, where it is used and where it still fails.",
    category: "ai-fundamentals", author: A, published: D, readMinutes: 6, courseSlug: "four-week-ai-training", reviewedBy: null,
    intro: "Artificial intelligence is one of the most used and least precisely defined terms in technology. This guide explains what it means in practice, so that you can read news about AI critically and decide what to learn.",
    sections: [
      { h: "A working definition", body: [
        "Artificial intelligence (AI) is the practice of building software that performs tasks which normally need human judgement: recognising speech, understanding text, spotting patterns in images, making predictions or choosing actions.",
        "The important word is *building*. AI is engineering. A system is called intelligent because of what it does, not because of any understanding of the world that we can verify.",
      ] },
      { h: "Two ways to build intelligent behaviour", body: [
        "Early AI relied on hand-written rules: if the temperature is above a threshold, then raise an alert. Rules are transparent and predictable, but they break when the world is messy.",
        "Modern AI mostly uses *learning*. Instead of writing rules, engineers provide examples, and an algorithm adjusts the numbers inside a model until its outputs match the examples. This is machine learning, and it is behind most AI products you use today.",
      ] },
      { h: "Where AI is used", body: [
        { list: ["Language: translation, search, summarisation, writing assistants", "Vision: reading documents, inspecting products, medical image support", "Prediction: demand forecasting, fraud detection, maintenance planning", "Recommendation: what to watch, read or buy", "Automation: routing tickets, extracting data from forms"] },
      ] },
      { h: "Where AI fails", body: [
        "AI systems learn from data, so they inherit the gaps and biases in that data. They can be confidently wrong, they can behave unpredictably on inputs unlike anything they saw during training, and many cannot explain their answers.",
        "That is why professional AI work includes evaluation, monitoring and human review — not just model building.",
      ] },
      { h: "What to learn first", body: [
        "You do not need to start with advanced mathematics. A sound path is: learn Python, learn to work with data, then study machine learning and finally generative AI. Build a small project at every stage.",
        { note: "Curious to try AI hands-on? Our four-week programme is designed as a practical first step." },
      ] },
    ],
  },
  {
    slug: "ai-vs-machine-learning-vs-deep-learning",
    metaTitle: "AI vs Machine Learning vs Deep Learning Explained",
    title: "AI vs Machine Learning vs Deep Learning: What's the Difference?",
    description: "How artificial intelligence, machine learning, deep learning and generative AI relate to each other — with simple examples.",
    category: "ai-fundamentals", author: A, published: D, readMinutes: 5, courseSlug: "ai-machine-learning", reviewedBy: null,
    intro: "These four terms are often used as if they mean the same thing. They do not. They are nested ideas, and knowing how they fit together makes it much easier to plan your learning.",
    sections: [
      { h: "The nesting", body: [
        "Think of four circles, each inside the previous one: **AI** contains **machine learning**, which contains **deep learning**, which contains most of today's **generative AI**.",
      ] },
      { h: "Artificial intelligence", body: ["The broadest idea: any technique that lets software perform tasks associated with human intelligence. It includes rule-based systems, search algorithms and learning systems."] },
      { h: "Machine learning", body: [
        "A subset of AI in which a system learns patterns from data instead of following hand-written rules. A spam filter trained on labelled emails is machine learning.",
        { list: ["Supervised learning: learn from labelled examples", "Unsupervised learning: find structure without labels", "Reinforcement learning: learn by trial, error and reward"] },
      ] },
      { h: "Deep learning", body: ["A subset of machine learning that uses neural networks with many layers. It excels at unstructured data such as images, audio and text, but typically needs more data and computing power than classical methods."] },
      { h: "Generative AI", body: ["Models that produce new content — text, images, code, audio. Large language models are deep learning models trained on very large text collections to predict the next token, which turns out to support surprisingly general behaviour."] },
      { h: "Which should you learn first?", body: [
        "Start with classical machine learning on tabular data. It teaches the discipline — data preparation, validation, metrics — that every later technique depends on. Then move to deep learning and generative AI with a sound foundation.",
      ] },
    ],
  },
  {
    slug: "how-to-start-machine-learning",
    metaTitle: "How to Start Learning Machine Learning: Roadmap",
    title: "How to Start Learning Machine Learning: A Step-by-Step Roadmap",
    description: "A realistic roadmap for beginners: the order to learn Python, data skills, core machine learning and projects, without getting lost in theory.",
    category: "machine-learning", author: A, published: D, readMinutes: 7, courseSlug: "ai-machine-learning", reviewedBy: null,
    intro: "Beginners often stall because they try to learn everything at once. This roadmap puts the topics in the order that makes each one easier.",
    sections: [
      { h: "Step 1 — Python and the terminal", body: ["Learn core Python: variables, control flow, functions, lists and dictionaries, files and errors. Learn to run scripts from a terminal and to keep code in Git. Plan a few weeks of daily practice."] },
      { h: "Step 2 — Working with data", body: [
        "Most of machine learning is data work. Learn NumPy for arrays and pandas for tables: loading, cleaning, filtering, grouping, joining. Practise on real, messy CSV files.",
        { code: "import pandas as pd\n\ndf = pd.read_csv(\"houses.csv\")\nprint(df.isna().mean().sort_values(ascending=False).head())\nprint(df.groupby(\"locality\")[\"price\"].median())", lang: "python" },
      ] },
      { h: "Step 3 — Just enough mathematics", body: ["You need intuition, not a degree: averages and spread, probability basics, correlation, and the idea of minimising an error. Learn each concept when a model needs it."] },
      { h: "Step 4 — Core models", body: ["Build a baseline, then linear and logistic regression, decision trees and ensembles using scikit-learn. Always compare against the simplest possible baseline so you know whether the model adds value."] },
      { h: "Step 5 — Evaluate honestly", body: ["Split data into training, validation and test sets. Choose metrics that match the real cost of mistakes. Look at errors, not just scores. This habit separates professionals from beginners."] },
      { h: "Step 6 — Ship something", body: ["Wrap a model in a small API and write a README explaining the data, the metric and the limits. A modest, well-documented project is worth more than ten notebooks copied from tutorials."] },
      { h: "Common mistakes", body: [{ list: ["Jumping into deep learning before understanding baselines", "Watching tutorials without building", "Reporting a single accuracy number", "Ignoring data quality"] }] },
    ],
  },
  {
    slug: "train-test-split-and-data-leakage",
    metaTitle: "Train/Test Split and Data Leakage Explained",
    title: "Train/Test Split and Data Leakage: Why Your Model Looks Better Than It Is",
    description: "Understand training, validation and test sets, and how data leakage silently inflates model scores — with Python examples.",
    category: "machine-learning", author: A, published: D, readMinutes: 6, courseSlug: "ai-machine-learning", reviewedBy: null,
    intro: "A model that scores 99% in your notebook and fails in production usually has one thing in common: leakage. Here is how to recognise and prevent it.",
    sections: [
      { h: "Why we split data", body: ["A model can memorise its training data. To measure how it will behave on new data, we hold some data back and evaluate on it. Typically we keep three parts:", { list: ["Training set: the model learns from this", "Validation set: used to compare models and tune settings", "Test set: used once, at the end, for an honest estimate"] }] },
      { h: "A basic split", body: [{ code: "from sklearn.model_selection import train_test_split\n\nX_train, X_test, y_train, y_test = train_test_split(\n    X, y, test_size=0.2, random_state=42, stratify=y\n)", lang: "python" }, "Use `stratify` for classification so class proportions stay similar in both parts."] },
      { h: "What is data leakage?", body: ["Leakage happens when information the model would not have at prediction time sneaks into training. The score looks excellent because the model is, in effect, cheating."] },
      { h: "Common leakage patterns", body: [{ list: ["Scaling or imputing using the whole dataset before splitting", "A feature that is derived from the target (for example, 'refund issued' when predicting churn)", "Duplicate rows or the same customer appearing in both train and test", "Random splits on time-ordered data, so the model sees the future"] }] },
      { h: "Preventing leakage", body: [
        "Put every preprocessing step inside a pipeline, so it is fitted only on training data.",
        { code: "from sklearn.pipeline import make_pipeline\nfrom sklearn.preprocessing import StandardScaler\nfrom sklearn.linear_model import LogisticRegression\n\nmodel = make_pipeline(StandardScaler(), LogisticRegression())\nmodel.fit(X_train, y_train)\nprint(model.score(X_test, y_test))", lang: "python" },
        "For time-ordered data, split by time. For grouped data, split by group. Ask of every feature: would I know this at the moment of prediction?",
      ] },
    ],
  },
  {
    slug: "evaluating-classification-models-precision-recall",
    metaTitle: "Precision, Recall and F1 Score Explained",
    title: "Accuracy Is Not Enough: Precision, Recall and the F1 Score Explained",
    description: "Learn why accuracy misleads on imbalanced data and how precision, recall, F1 and the confusion matrix help you evaluate classifiers.",
    category: "machine-learning", author: A, published: D, readMinutes: 6, courseSlug: "ai-machine-learning", reviewedBy: null,
    intro: "Suppose 1 in 100 transactions is fraudulent. A model that always says 'not fraud' is 99% accurate — and completely useless. Better metrics reveal the difference.",
    sections: [
      { h: "The confusion matrix", body: ["Every prediction of a yes/no classifier falls into one of four groups:", { list: ["True positive: predicted yes, actually yes", "False positive: predicted yes, actually no", "False negative: predicted no, actually yes", "True negative: predicted no, actually no"] }] },
      { h: "Precision and recall", body: [
        "**Precision** = true positives ÷ (true positives + false positives). Of the cases we flagged, how many were right?",
        "**Recall** = true positives ÷ (true positives + false negatives). Of the real cases, how many did we catch?",
        "They trade off. Flagging more cases raises recall but usually lowers precision.",
      ] },
      { h: "The F1 score", body: ["F1 is the harmonic mean of precision and recall. It is a convenient single number when both matter, but it hides which kind of error dominates, so keep looking at both."] },
      { h: "In Python", body: [{ code: "from sklearn.metrics import classification_report, confusion_matrix\n\ny_pred = model.predict(X_test)\nprint(confusion_matrix(y_test, y_pred))\nprint(classification_report(y_test, y_pred))", lang: "python" }] },
      { h: "Choosing the right metric", body: [
        "Decide by the cost of mistakes. A medical screening tool should favour recall (missing a case is costly); a system that automatically blocks accounts should favour precision (false alarms upset customers). Write down the choice and the reason — it is part of a good model report.",
      ] },
    ],
  },
];
