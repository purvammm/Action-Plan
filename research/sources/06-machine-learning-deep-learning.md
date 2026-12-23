# Sources: 06 · Machine Learning and Deep Learning

Sources consulted while writing [`prompts/06-machine-learning-deep-learning.md`](../../prompts/06-machine-learning-deep-learning.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted 23 December 2026. "Date" is the date shown on the page or in the search listing; "n.d." means none was shown. Secondary sources are marked; their facts are in A12 for checking against the official page.

## Libraries and runtimes

1. PyTorch, "PyTorch 2.16 Release Blog". https://pytorch.org/blog/pytorch-2-16-release-blog/. 17 Dec 2026. Current PyTorch release; informed A7 and A12 item 2.
2. PyTorch developer forum, "Release 2.16.0 key dates". https://dev-discuss.pytorch.org/t/release-2-16-0-key-dates/3472. Nov 2026. GA on 16 Dec 2026; informed A12 item 2.
3. PyTorch developer forum, "PyTorch 2.16 Final RC Available". https://dev-discuss.pytorch.org/t/pytorch-2-16-final-rc-available/3649. Dec 2026. TorchVision is ABI-stable and no longer ships in sync with PyTorch; informed A7 and A12 item 2.
4. PyTorch, "PyTorch 2.16 Release Live Q&A". https://pytorch.org/event/pytorch-2-16-release-live-qa/. Dec 2026. Native Metal kernels for attention, LSTM and FFT on Apple Silicon, ahead-of-time compilation; informed the macOS set-up note.
5. scikit-learn, "Release Highlights for scikit-learn 1.10". https://scikit-learn.org/stable/auto_examples/release_highlights/plot_release_highlights_1_10_0.html. Dec 2026. Native categorical splits, `alpha` replacing `C` in `LogisticRegression` (removal of `C` in 1.14), `solver="auto"` and Newton coordinate-descent solvers, metadata-routing auto-requests; informed 4.4, 4.5, 6.1, 7.2, A12 item 3 and A13.
6. Plotly blog, "scikit-learn 1.10: Categorical Random Forests and Lasso GLMs" (secondary). https://plotly.com/blog/scikit-learn-1-10/. Dec 2026. Release date 9 Dec 2026; informed A12 item 3.
7. Let's Data Science, "Scikit-learn 1.10.0 adds native categorical support" (secondary). https://letsdatascience.com/news/scikit-learn-1100-adds-native-categorical-support-to-trees-a-3f3d1e35. Dec 2026. Supports Python 3.12 to 3.15, including free-threaded builds; informed A12 item 1.
8. scikit-learn, "Release Highlights for scikit-learn 1.9". https://scikit-learn.org/1.10/auto_examples/release_highlights/plot_release_highlights_1_9_0.html. n.d. Experimental callbacks; checked for changes that affect lessons (none required).
9. pandas, "What's new in 3.0.0 (January 21, 2026)". https://pandas.pydata.org/pandas-docs/version/3.0/whatsnew/v3.0.0.html. 21 Jan 2026. Default `str` dtype and Copy-on-Write; informed 1.3, A12 item 4 and A13.
10. pandas, "Working with text data" (3.1.2 documentation). https://pandas.pydata.org/docs/user_guide/text.html. n.d. Current 3.1.x line and `str` dtype behaviour; informed A7.
11. InfoQ, "Pandas 3.0 Introduces Default String Dtype and Copy-on-Write Semantics". https://www.infoq.com/news/2026/02/pandas-library/. Feb 2026. What breaks when upgrading; informed the pandas 3 migration notes page.
12. NumPy, "NumPy 2.5.0 Release Notes" and news page. https://numpy.org/doc/stable/release/2.5.0-notes.html and https://numpy.org/news/. 21 Jun 2026. Drops Python 3.11, supports 3.12 to 3.14, expires 2.0-era deprecations; informed A7 and A12 items 1 and 4.
13. Python, "Python 3.15.0 (final) is here!". https://blog.python.org/2026/10/python-3150-final-is-here/. 9 Oct 2026. Informed A7 and A12 item 1.
14. Pyodide documentation (stable). https://pyodide.org/en/stable/. n.d. Version 314.0.8; NumPy, pandas, SciPy, Matplotlib and scikit-learn are ported; informed A7 and A12 item 7.
15. Pyodide blog, "Pyodide 314.0 Release". https://blog.pyodide.org/posts/314-release/. Jun 2026. The 2026 ABI built on CPython 3.14; informed A12 item 7.
16. scikit-learn pull request #35607, "Add Python 3.15 to Pyodide wheels". https://github.com/scikit-learn/scikit-learn/pull/35607. Dec 2026. pandas not yet available for the 3.15-based Pyodide; informed A12 item 7.
17. TechnoLynx, "WebAssembly Python for Inference" (secondary). https://www.technolynx.com/post/webassembly-python-for-inference-how-pyodide-and-wasm-actually-work/. Dec 2026. No official PyTorch support in Pyodide, roughly 3–5x slower than native; informed the in-browser execution rules.
18. XGBoost documentation, "3.2.0 (Feb 9, 2026)" and release index. https://xgboost.readthedocs.io/en/latest/changes/v3.2.0.html. Feb–Jun 2026. CLI removed in 3.2; 3.3.0 on 17 Jun 2026; docs at 3.5.0-dev; informed A12 item 5.
19. GitClear, "LightGBM v4.7.0 Release", and SynapseML issue #2753. https://www.gitclear.com/open_repos/Microsoft/lightgbm/release/v4.7.0 and https://github.com/microsoft/SynapseML/issues/2753. 2026. Current LightGBM line; informed A7.
20. Preferred Networks, "PFN Releases Rustuna alongside Optuna v5.0". https://www.preferred.jp/en/news/pr20260907. 7 Sep 2026. Optuna 5.0 release; informed 7.4 and A12 item 6.
21. Optuna v5.0.0 release notes (SourceForge mirror). https://sourceforge.net/projects/optuna.mirror/files/v5.0.0/. Sep 2026. Multivariate TPE and the constant-liar strategy on by default; informed 7.4 and A12 item 6.
22. Hugging Face blog, "Transformers v5", and the blog post on the v5 tokeniser redesign. https://huggingface.co/blog/transformers-v5 and https://github.com/huggingface/blog/blob/main/tokenizers.md. Dec 2025. API changes used in M14; informed 14.1 and A12 item 9.
23. Hugging Face forum, "Fourteen more measured notes for transformers". https://discuss.huggingface.co/t/fourteen-more-measured-notes-for-transformers-with-runnable-checks/192377. 22 Nov 2026. Release line around 5.23 at the time; informed A12 item 9.

## Free GPUs

24. AIMultiple, "Free cloud GPU", and Kaggle docs, "Efficient GPU usage". https://aimultiple.com/free-cloud-gpu and https://www.kaggle.com/docs/efficient-gpu-usage. Oct 2026. P100 retired 15 Sep 2026; two T4s; about 30 hours a week; 12-hour sessions; informed A7 and A12 item 8.
25. Substack, "Kaggle's Free GPUs for AI Experiments" (secondary). https://nandigamharikrishna.substack.com/p/kaggles-free-gpus-for-ai-experiments. Oct 2026. T4 x2 machine specification (16 GB each, 4 CPU cores, 29 GB RAM); informed A7.
26. Kaggle product feedback thread on notebooks used as public LLM servers. https://www.kaggle.com/discussions/product-feedback/743898. Sep 2026. GPU congestion; informed the "no public tunnels" guardrail.
27. Google Colab FAQ. https://research.google.com/colaboratory/faq.html. n.d. Free access to GPUs with dynamic limits; informed A7.
28. dev.to, "RunPod vs Colab in December 2026" (secondary). https://dev.to/wayne_lay_957709c8ebac47a/runpod-vs-colab-in-december-2026-027-an-hour-vs-free-and-queued-4948. Dec 2026. Free sessions up to 12 hours, no published GPU table; informed A7 and A12 item 8.
29. Xenospectrum, "Google AI Plans Now Include Colab Benefits" (secondary). https://xenospectrum.com/en/google-ai-colab-gemma-training/. 11 Oct 2026. Paid Google AI plans include Colab compute units; informed the "paid compute is optional" note.

## Building a GPT from scratch

30. karpathy/nanochat discussion "The best ChatGPT that $100 can buy" and the NVIDIA nanochat playbook. https://github.com/karpathy/nanochat/discussions/1 and https://build.nvidia.com/playbooks/nanochat. Oct 2025 and Mar 2026. Shape of a minimal end-to-end GPT pipeline; informed M13's scope (the course's own GPT is smaller and laptop-sized).
31. karpathy/build-nanogpt README. https://github.com/karpathy/build-nanogpt/blob/master/README.md. n.d. Building a GPT step by step from an empty file; informed the lesson order in M13 (original course code, linked as further reading).

## Jobs, interviews and certifications

32. jobaaj postings: SHC Technologies AI/ML Engineer (Hyderabad), Demandbase Machine Learning Engineer II (Hyderabad), convin Machine Learning Engineer (Bengaluru). https://www.jobaaj.com/job/shc-technologies-ai-ml-engineer-hyderabad-chennai-bengaluru-3-to-6-years-2368104, https://www.jobaaj.com/job/demandbase-machine-learning-engineer-ii-hyderabad-secunderabad-telangana-telangana-5-to-7-years-2371925, https://www.jobaaj.com/job/convin-machine-learning-engineer-bengaluru-bangalore-karnataka-2-to-5-years-2371926. 21 Dec 2026. PyTorch, TensorFlow and scikit-learn plus LLM and RAG exposure; fine-tuning and distilling small models; Triton and vLLM; informed A4.
33. Weekday, "How to Hire Machine Learning Engineers in 2026". https://www.weekday.works/post/how-to-hire-machine-learning-engineers. Dec 2026. Interviews cover coding, ML fundamentals and ML system design; informed A4 and A10.
34. TechScreen, "The Machine Learning Engineer Interview Guide (2026)". https://techscreen.app/articles/machine-learning-engineer-interview-guide-2026. Jun 2026. Five-to-seven-round loops; informed A4.
35. Interview Query, "Flipkart Machine Learning Engineer Interview Guide 2026". https://www.interviewquery.com/guides/flipkart-ml-engineer. Dec 2026. Candidate reports of writing logistic-regression and cross-entropy losses and explaining RoPE; informed A4 and must-include questions 4 and 32.
36. TensorTonic, "Google ML Engineer Interview Guide". https://www.tensortonic.com/guides/google-machine-learning-engineer-interview. Dec 2026. Coding, ML domain and ML system design rounds; informed A10 formats.
37. AI Engineering Insider, "AI Engineering Interviews in Europe: 20 Markets, 150 Questions". https://aiengineeringinsider.substack.com/p/ai-engineering-interviews-in-europe. Nov 2026. Reported questions on ridge derivations, softmax cross-entropy gradients, initialisation, PyTorch fill-in tasks and debugging a training notebook; informed A4, A10 and M10.
38. Second Talent, "Top 30 ML System Design Interview Questions and Answers" (secondary). https://www.secondtalent.com/interview-guide/ai-ml-engineers-system-design/. Oct 2026. LLM-serving questions alongside classic designs; TorchServe no longer maintained; informed 17.3 and A12 item 14.
39. Google Cloud, "Professional Machine Learning Engineer" certification page and exam guide. https://cloud.google.com/learn/certification/machine-learning-engineer and https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf. 2026. Exam updated for the move from Vertex AI to the Gemini Enterprise Agent Platform; informed A10.
40. dev.to, "Google Cloud PMLE Exam Guide 2026" (secondary). https://dev.to/sajeevsebastian/google-cloud-pmle-exam-guide-2026-format-sections-and-study-plan-5coi. Oct 2026. Current guide dated 1 Jun 2026; informed A12 item 13.
41. AWS, "AWS Certified Machine Learning Engineer – Associate". https://aws.amazon.com/certification/certified-machine-learning-engineer-associate/. Dec 2026. Updated version open for registration from 1 Sep 2026; last day for MLA-C01 is 13 Jan 2027; informed A10 and A12 item 13.
42. GitHub gist, "TabPFN 3.5 vs boosted trees across training sizes and geographic splits" (secondary). https://gist.github.com/Eric-Kambire/0c86b2e9d6733bb9fe5b14974987aabf. Dec 2026. Tabular foundation models can match boosted trees on some splits and not others; informed 6.6 (awareness only).
43. Pack research note, "Skills research: 15 high-paying tech skills" (sections 4.4 and 6). [research/skills-research.md](../skills-research.md). 23 Dec 2026. ML pay and demand evidence and the course's place in Track B; informed A3 and A4.
