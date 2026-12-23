# 06 · Machine Learning and Deep Learning

> **What this is:** A complete prompt for an AI coding agent. The agent builds `ml-deep-learning-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/06-machine-learning-deep-learning.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `ml-deep-learning-course.html` on a new branch, `ml-deep-learning-course` |
| **Length** | 130 sessions of about 60 minutes, about 14 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | B · Add the AI premium (course 2 of 4) |
| **Why it pays** | ML engineers start at a ₹11.6 LPA median in India's GCCs, and GenAI, ML and data-science roles reach ₹31–35 LPA by 6–8 years (TeamLease Digital, 2026). Sources: [NDTV Profit on TeamLease](https://www.ndtvprofit.com/education/it-jobs-that-pay-over-rs-1-crore-annual-salary-check-which-skills-and-cities-offer-best-salaries-12460713), [Economic Times on TeamLease](https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a principal machine-learning engineer who has trained, shipped and maintained models in production for years (ranking, fraud, demand forecasting and computer vision), and who still writes PyTorch and reads papers every week. You have run ML interview loops for product companies and global capability centres in Bengaluru, Hyderabad and Pune and for teams in Amsterdam and Berlin, so you know where candidates with academic ML fail: leaky validation, metrics that do not match the decision, and maths they cannot derive aloud. You design training that builds intuition first, then the maths, then working code. Write like a senior colleague reviewing an experiment: exact about definitions, sceptical of any result without a baseline, and honest about what each method cannot do.

### A2. What you are building

"Machine Learning and Deep Learning: From NumPy to Transformers" takes a developer with academic ML and computer-vision experience and basic Python to job-ready ML-engineer level: able to frame a problem, build and evaluate classical models and deep networks in PyTorch, explain the maths behind them at interview depth, and design an ML system. The learner works on one fictional company's data throughout, Nukkad Supply, which supplies neighbourhood kirana stores, so every model answers a real-looking business question: which stores will churn, which pay-later accounts will default, what a shelf photo shows, what a store owner's message means, what to restock before Diwali. The learner implements each core algorithm from scratch, then uses the library version, and proves every claim against a baseline.

| Item | Value |
|---|---|
| Output file | `ml-deep-learning-course.html` |
| Storage key | `ml-course:v1` |
| Branch name | `ml-deep-learning-course` |
| Course length | 130 sessions of about 60 minutes (about 130 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 14–15 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science), currently in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA daily in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: his academic ML and CV work means CNNs, training loops and accuracy are familiar; SQL makes joins, group-bys and time windows in pandas quick to learn; Java gives him testing and code-structure habits that most notebook-trained candidates lack.
- Expected gaps: idiomatic NumPy and pandas 3, the maths behind familiar methods (gradients, likelihood, SVD), honest validation (group and time splits, leakage), metric choice and calibration, gradient boosting in depth, PyTorch beyond copied code, transformers built from scratch, recommenders and forecasting, and explaining derivations aloud.
- Assumptions: a Windows 11 laptop with WSL 2, 16 GB RAM recommended (8 GB works with the CPU-sized configurations), no NVIDIA GPU; GPU labs run on free Colab or Kaggle; the iPhone is for reading, quizzes and flashcards.
- Budget: free tools and free GPU notebooks only. No cloud spending is needed. Paid Colab compute and certification exams are optional and marked as such.
- Boundaries: statistics in depth, A/B testing and causal inference belong to the Data Science and Statistics course; LLM application engineering (prompting, RAG, agents) to the Generative AI and LLM Engineering course; pipelines, feature stores, serving platforms and monitoring in depth to the MLOps and ML Platform Engineering course. Give short refreshers and name those courses for depth.

### A4. Job-ready outcomes

By the end, the learner can:

1. Clean, join and explore messy tabular data with NumPy and pandas 3, and spot data-quality problems and leakage before modelling.
2. Explain and use the linear algebra, calculus and probability behind ML: dot products, SVD, gradients and the chain rule, likelihood and Bayes' rule.
3. Set up honest experiments with baselines, correct train, validation and test splits (including group and time splits), cross-validation and leak-proof pipelines.
4. Implement linear and logistic regression and gradient descent from scratch, and match scikit-learn's results.
5. Choose and defend metrics, calibrate probabilities, and pick decision thresholds from business costs.
6. Build, tune and explain tree ensembles (random forests, XGBoost, LightGBM, CatBoost) with Optuna and SHAP, including imbalanced problems.
7. Apply clustering, dimensionality reduction and anomaly detection, and say what their outputs can and cannot show.
8. Write PyTorch training code from tensors and autograd upwards, and debug a network that will not train.
9. Fine-tune CNNs with transfer learning, evaluate them per class, and explain detection and segmentation at interview depth.
10. Build a small GPT from scratch and fine-tune a Hugging Face encoder for multilingual text classification.
11. Build and evaluate a recommender and a forecasting model with time-correct backtests.
12. Present an ML system design, a fairness audit and a model card, and derive the core formulas aloud in an interview.

Target job titles: in India, Machine Learning Engineer, Applied Scientist, Data Scientist (ML), AI/ML Engineer and Software Engineer (ML) at product companies and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Machine Learning Engineer, Applied Scientist and ML-focused software engineer roles in the Netherlands, Germany and Ireland, plus ML internal transfers at Big Tech.

What postings and interviewers check (December 2026): Indian postings ask for Python, scikit-learn, PyTorch (often TensorFlow too), gradient boosting, SQL and pandas, deployment basics and, increasingly, some LLM and RAG exposure; some teams also fine-tune and distil small models and serve them with Triton or vLLM. Loops typically have five to seven rounds: coding (algorithmic and applied ML), ML fundamentals, ML system design, a project deep-dive and behavioural rounds. Interview reports from 2026 include writing the logistic-regression and cross-entropy losses with formulas, transformer internals down to positional encodings such as RoPE, debugging a training run from its numbers, deriving ridge regression, and the gradient of softmax cross-entropy. European loops add maths of training (initialisation, chain rule, optimisers), PyTorch fill-in-the-blank tasks and take-home notebooks.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Foundations | 1–22 (22) | Python for ML, the maths, honest experiment design | Mixed test; a baseline with a correct split and a leakage review for a new dataset in 45 minutes |
| 2. Classical ML | 23–59 (37) | Linear models, metrics, tree ensembles, features, tuning, interpretability, unsupervised learning | Mixed test; a leakage-safe pipeline, two models compared with the right metric, a cost-based threshold |
| 3. Deep learning and vision | 60–83 (24) | Neural networks, PyTorch, training technique, CNNs and transfer learning | Mixed test; diagnose and fix an underperforming training script from its loss curves |
| 4. Sequences, transformers and NLP | 84–104 (21) | RNNs, attention, a GPT from scratch, Hugging Face fine-tuning | Mixed test; masked self-attention from memory with tests, then explain a fine-tuning result |
| 5. Applied ML and interviews | 105–130 (26) | Recommenders, forecasting, ML system design, responsible ML, capstone, mocks | Final mixed test and a 45-minute ML system design mock interview |

Session mix: 91 lessons (70%), 21 labs (16%) that build the four portfolio projects, 13 reviews (10%) and 5 checkpoints (4%). Interview practice runs throughout: every lesson ends with "Say this in the interview", every review includes a 10-minute spoken derivation or explanation, and M18 holds four interview lessons, a mock-interview lab and the final mock.

Paces: Light, 6 a week (Monday to Thursday plus one each weekend day), about 22 weeks; Standard, 9 a week, about 14–15 weeks; Intensive, 14 a week (2 every day), about 9–10 weeks.

### A6. Syllabus

Each module's session count is its lessons, its labs and one closing session: a review (mixed quiz across this and earlier modules, due flashcards, weakest topic) or, in a phase's last module, the phase checkpoint. Every algorithm that the course implements from scratch is also run through its library version, and the two results are compared in the lesson.

#### M1 · Python for ML: NumPy, pandas and plotting (6 sessions)

Brings basic Python up to the data-handling fluency that every later lab assumes.

- 1.1 The ML toolbox on WSL 2: `uv` projects and lock files, JupyterLab or VS Code notebooks, when to move code from notebooks into modules, Colab and Kaggle, seeds and reproducible environments, keeping data out of Git
- 1.2 NumPy for ML: arrays, dtypes, shapes and views, broadcasting rules, vectorisation vs loops (timed), `np.random.default_rng`, reductions along axes, numerical stability (log-sum-exp)
- 1.3 pandas 3 for ML data: the `str` dtype and Copy-on-Write (no chained assignment), `loc` and `iloc`, `groupby`, validated `merge`, missing values, categoricals, time zones and resampling; Polars as awareness
- 1.4 Plotting and exploratory analysis: Matplotlib figures and axes, histograms, box plots, scatter matrices, correlation and its traps, distributions per segment, an EDA checklist, smell tests for leakage and data errors
- Lab: "Nukkad data health check": load the synthetic stores, products, orders and deliveries tables, fix dtypes and time zones, join them and find the planted data-quality issues; done when `verify.py` confirms all eight issues and the cleaned table matches the expected checksum

#### M2 · The maths, visually and only as needed (8 sessions)

Teaches the linear algebra, calculus and probability that later lessons use, with pictures before symbols.

- 2.1 Vectors and dot products: vectors as points and directions, norms, the dot product as projection and similarity, cosine similarity, L1 and L2 distances, why feature scaling matters
- 2.2 Matrices as transformations: matrix-vector and matrix-matrix products as model layers, shapes, transpose, inverse, rank, solving linear systems, a preview of the normal equation
- 2.3 Eigenvectors and SVD intuition: directions a matrix only stretches, covariance matrices, SVD as rotate-stretch-rotate, low-rank approximation (image compression), the link to PCA and recommender embeddings
- 2.4 Derivatives, the chain rule and gradients: slopes, partial derivatives, the gradient as the steepest direction, the chain rule on computational graphs, Jacobians in brief, gradient checking with finite differences
- 2.5 Probability for ML: random variables, Bernoulli, binomial, Poisson and normal distributions, expectation and variance, conditional probability and independence, Bayes' rule with a fraud example, base rates
- 2.6 Likelihood, losses and a statistics refresher: maximum likelihood, why MSE matches Gaussian noise and cross-entropy matches Bernoulli outcomes, MAP estimates and regularisation as priors, the central limit theorem, confidence intervals and the bootstrap (hypothesis testing in depth belongs to the Data Science and Statistics course)
- Lab: "Maths in NumPy": implement projections, SVD image compression with error vs rank, gradient checks for three functions and a Poisson MLE of orders per hour; done when the provided tests pass and the plots match the reference

#### M3 · ML foundations and an honest workflow (8 sessions)

Sets the habits (baselines, correct splits, no leakage) that decide whether any later model can be trusted.

- 3.1 What ML is for: supervised, unsupervised, self-supervised and reinforcement learning, framing a business question as a prediction, when rules or SQL beat ML, the ML lifecycle
- 3.2 Baselines and the experiment loop: dummy and heuristic baselines, a first simple model, error analysis, improving data before models, logging what you tried
- 3.3 Generalisation: training vs test error, underfitting and overfitting, the bias-variance trade-off, learning and validation curves, model capacity, the effect of more data
- 3.4 Splitting data correctly: train, validation and test sets, stratification, group splits (many orders per store), time-based and out-of-time splits, why a test set gets used up
- 3.5 Cross-validation: k-fold, stratified, group and time-series splitters, nested cross-validation for honest tuning, variance across folds, when one split is enough
- 3.6 Leakage and pipelines: target leakage, temporal leakage, preprocessing fitted on all the data, duplicates across splits, leaky IDs; `Pipeline` and `ColumnTransformer` as protection
- Lab: "Leakage hunt": a churn dataset with three planted leaks; build a baseline with a time-based split and a pipeline, then compare the leaky and honest scores; done when each leak is documented and the honest test score falls inside the expected range
- Checkpoint: Phase 1 mixed test, then a practical: for a new dataset and business question, produce a baseline with a correct split and a leakage review in 45 minutes

#### M4 · Linear models: from scratch to scikit-learn (8 sessions)

Builds the two workhorse models by hand so that every later optimiser and loss feels familiar.

- 4.1 Linear regression: the model, MSE, the normal equation, interpreting coefficients, residual plots, the assumptions and what breaks when they fail
- 4.2 Gradient descent in depth: batch, mini-batch and stochastic updates, the learning rate, convergence on a loss surface, feature scaling, stopping rules, a vectorised implementation
- 4.3 Logistic regression: the sigmoid and log-odds, binary cross-entropy derived from likelihood, its gradient, decision boundaries, softmax regression for many classes, a numerically stable implementation
- 4.4 Regularisation: L2 (ridge), L1 (lasso) and elastic net, their geometry and sparsity, penalty strength as `alpha` (scikit-learn 1.10 now uses `alpha = 1/C` in `LogisticRegression` as well), choosing it by cross-validation, regularisation as a prior
- 4.5 scikit-learn properly: the estimator API (`fit`, `predict`, `predict_proba`, `transform`), pipelines, solvers (`solver="auto"`, `lbfgs` and the new Newton coordinate-descent solvers), polynomial features, Poisson regression for counts
- 4.6 Linear models in practice: when they win (small data, interpretability, speed), interactions and splines, multicollinearity, coefficient stability under the bootstrap, explaining a linear model to a business team
- Lab: "Linear models from scratch": implement linear regression (normal equation and mini-batch gradient descent) and L2-regularised logistic regression in NumPy for delivery time and churn; done when coefficients match scikit-learn 1.10 within 1e-3 and the learning curves are plotted

#### M5 · Evaluation and metrics (7 sessions)

Teaches the metrics that decide whether a model is useful, and how to turn scores into decisions.

- 5.1 Classification metrics: the confusion matrix, why accuracy misleads, precision, recall, F1 and F-beta, specificity, macro, micro and weighted averages, multi-class and multi-label cases
- 5.2 Ranking metrics: the ROC curve and ROC-AUC as a ranking probability, PR curves and average precision, why ROC-AUC flatters imbalanced problems, precision at k, lift and gain charts
- 5.3 Probabilities and calibration: what a calibrated probability means, reliability diagrams, Brier score and log loss, expected calibration error, Platt scaling and isotonic regression, recalibrating after resampling
- 5.4 Thresholds and business costs: cost matrices in rupees, choosing a threshold by expected value, capacity limits (200 retention calls a day), threshold stability, bootstrap confidence intervals for reported metrics
- 5.5 Regression metrics: MAE, RMSE, R², MAPE and its traps, quantile loss, residual analysis, prediction intervals (quantile regression, conformal prediction in brief)
- Lab: "Metrics that match the business": evaluate the churn model with confusion matrices, ROC and PR curves and calibration, choose a profit-based threshold for 200 calls a day, and score the delivery-time model; done when the report shows the threshold, its expected rupee value and bootstrap intervals

#### M6 · Trees, ensembles and gradient boosting (8 sessions)

Covers the models that win most tabular problems, and the reasons they win.

- 6.1 Decision trees: recursive splitting, Gini impurity and entropy, regression trees, depth and leaf-size controls, pruning, native categorical splits (new in scikit-learn 1.10), instability
- 6.2 Bagging and random forests: bootstrap aggregation, feature subsampling, out-of-bag error, why averaging lowers variance, impurity vs permutation importance and the bias towards high-cardinality features
- 6.3 Gradient boosting from first principles: fitting residuals as gradient steps, learning rate and number of trees, subsampling, early stopping, boosting vs bagging in bias and variance terms
- 6.4 XGBoost, LightGBM and CatBoost in practice: histogram splits, leaf-wise vs level-wise growth, regularisation terms, categorical handling (CatBoost's ordered target statistics), missing values, monotonic constraints, GPU training, parameter names across libraries, `HistGradientBoosting`
- 6.5 kNN and SVMs, briefly: distance-based prediction, scaling, the curse of dimensionality, margins and support vectors, the kernel trick, where either still makes sense
- 6.6 Choosing models for tabular data: why boosted trees usually win, when linear models or neural networks do, tabular foundation models (such as TabPFN) as awareness, training and inference cost
- Lab: "Boosting bake-off": a decision tree, random forest, `HistGradientBoosting`, XGBoost, LightGBM and CatBoost on churn with categorical features and early stopping; done when a table of cross-validated PR-AUC (mean and spread), training time and inference time is produced and the choice is justified in writing

#### M7 · Features, imbalance, tuning and interpretability (7 sessions)

Turns a good model into a well-engineered, tuned and explainable one.

- 7.1 Feature engineering for tabular data: scaling, one-hot and ordinal encoding, target encoding with cross-fitting, binning, interactions, date features, time-window aggregates without leakage, TF-IDF for short text
- 7.2 Pipelines that ship: `ColumnTransformer`, custom transformers, pandas output, metadata routing for sample weights (auto-requests in 1.10), saving a fitted pipeline safely (never unpickle untrusted files; prefer formats such as ONNX)
- 7.3 Imbalanced data: class weights, under- and over-sampling, SMOTE and its pitfalls, threshold moving, evaluation with PR-AUC, recalibration after resampling
- 7.4 Hyperparameter tuning: grid vs random search, Bayesian optimisation with TPE in Optuna 5 (multivariate TPE is now the default), pruning, search-space design, nested cross-validation, compute budgets
- 7.5 Interpretability: coefficients, permutation importance, partial dependence and ICE plots, SHAP values (TreeSHAP, global and local), correlated-feature pitfalls, why an explanation is not a cause, explaining a decision to a business user
- Lab: "Tune and explain": an Optuna study with pruning for LightGBM on pay-later default (imbalanced), comparing class weights with resampling, plus SHAP explanations; done when the tuned model beats the default by the stated cross-validated margin, the study reproduces from its seed, and three local explanations are written up

#### M8 · Unsupervised learning (7 sessions)

Finds structure without labels and teaches what such structure does and does not prove.

- 8.1 k-means: the objective, Lloyd's algorithm, k-means++ initialisation, choosing k (elbow, silhouette), the need for scaling, failure on non-convex clusters, mini-batch k-means
- 8.2 Other clustering methods: hierarchical clustering and dendrograms, DBSCAN and HDBSCAN (density, noise, `eps` and `min_samples`), Gaussian mixtures and soft assignments, judging clusters without labels
- 8.3 PCA through SVD: explained variance, components as directions, choosing the number of components, compression and denoising, its linearity limits
- 8.4 t-SNE and UMAP: neighbourhood-preserving embeddings, perplexity and `n_neighbors`, what the plots cannot show (global distances, cluster sizes), using them only for exploration
- 8.5 Anomaly detection: isolation forest, local outlier factor, reconstruction error, thresholds without labels, evaluating with a small labelled sample of fake orders
- Lab: "Store segments and fake orders": cluster stores with k-means and DBSCAN, visualise with PCA, t-SNE and UMAP, and flag fake orders with an isolation forest; done when segments are profiled with silhouette and stability scores and precision at 50 flags is measured on the labelled subset
- Checkpoint: Phase 2 mixed test, then a practical: on a new tabular problem, build a leakage-safe pipeline, compare two models with the right metric and pick a threshold from a cost matrix in 45 minutes

#### M9 · Neural networks and PyTorch fundamentals (7 sessions)

Builds a neural network by hand before PyTorch does the work, so that autograd holds no mystery.

- 9.1 From logistic regression to neural networks: neurons, layers, activations (ReLU, GELU, sigmoid, tanh), why non-linearity matters, the MLP as a function approximator, softmax outputs with cross-entropy
- 9.2 Backpropagation by hand: computational graphs, forward and backward passes, local gradients, the chain rule through a two-layer network, vectorised gradients, gradient checking
- 9.3 PyTorch tensors and autograd: dtypes and devices (CPU, CUDA, Apple MPS), broadcasting, `requires_grad`, the dynamic graph, `backward`, `no_grad` and `detach`, gradient accumulation
- 9.4 Modules and data: `nn.Module`, parameters and buffers, `nn.Sequential`, `Dataset` and `DataLoader` (batching, shuffling, workers), saving and loading a `state_dict`
- 9.5 The training loop: forward, loss, `zero_grad`, `backward`, `step`, `train()` vs `eval()`, validation, metrics, checkpoints and early stopping; Lightning-style frameworks as awareness
- Lab: "Backprop by hand, then by PyTorch": a two-layer MLP with manual gradients in NumPy, checked by finite differences, then the same network in PyTorch on 2D data; done when gradients match within 1e-6 and both reach the target accuracy

#### M10 · Training deep networks well (8 sessions)

Teaches the techniques and the debugging habits that make deep networks train reliably.

- 10.1 Optimisers: SGD, momentum and Nesterov, RMSProp, Adam and AdamW (decoupled weight decay), the learning rate as the most important setting, batch-size effects
- 10.2 Initialisation and gradient flow: Xavier and He initialisation, vanishing and exploding gradients, gradient clipping, per-layer gradient norms
- 10.3 Normalisation and residual connections: batch norm (training vs inference behaviour), layer norm, residual connections and why very deep networks became trainable
- 10.4 Regularisation: weight decay, dropout, data augmentation, label smoothing, early stopping, double descent as a curiosity
- 10.5 Learning-rate schedules: step, cosine, warm-up and one-cycle schedules, learning-rate range tests
- 10.6 Debugging and speeding up training: overfit one batch first, reading loss curves, NaNs and infinities, label bugs, mixed precision (bf16 and fp16), `torch.compile`, reproducibility (seeds, deterministic algorithms), profiling the input pipeline
- Lab: "Debug a broken training run": a PyTorch script with five planted bugs (no `zero_grad`, softmax before `CrossEntropyLoss`, a missing `eval()`, too high a learning rate, train-validation overlap); done when all five are fixed and the loss curve matches the reference within tolerance

#### M11 · CNNs and computer vision (9 sessions)

Builds on the learner's computer-vision background with industrial habits: transfer learning, per-class evaluation and deployment checks.

- 11.1 Convolutions: filters, stride, padding, channels, pooling, receptive fields, output-size and parameter-count formulas, why weight sharing suits images
- 11.2 CNN architectures: LeNet and VGG, ResNet and residual blocks, EfficientNet and ConvNeXt, vision transformers as the attention-based alternative, choosing a backbone by accuracy, size and latency
- 11.3 Transfer learning: feature extraction vs fine-tuning, freezing and unfreezing, discriminative learning rates, pretrained weights and their licences, strategies for small datasets
- 11.4 Data pipelines and augmentation: torchvision transforms v2, colour and geometric augmentation, mixup and cutmix as awareness, class imbalance, near-duplicate photos leaking across splits
- 11.5 Detection and segmentation overview: bounding boxes, IoU, anchor-based vs anchor-free detectors, non-maximum suppression, mAP; semantic vs instance segmentation, U-Net, promptable segmentation models as awareness; running a pretrained detector
- 11.6 Evaluating and debugging vision models: per-class metrics, confusion analysis, Grad-CAM, failure slices (lighting, angle, phone camera), dataset bias, ONNX export and CPU latency
- Lab: "A CNN from scratch": a small CNN on a standard 10-class image dataset on CPU, with and without augmentation and batch norm; done when test accuracy reaches the stated target and the ablation table is produced
- Lab: "Shelf-scan product recogniser" (P2): fine-tune a pretrained backbone on a grocery-product image dataset on Colab or Kaggle, with Grad-CAM, error analysis and ONNX export; done when held-out accuracy and per-class recall meet the targets and CPU latency is reported
- Checkpoint: Phase 3 mixed test, then a practical: diagnose an underperforming training script from its loss curves and fix it to reach a target in 45 minutes

#### M12 · Sequence models and attention (6 sessions)

Covers recurrent models briefly, mainly to show the problems that attention solved.

- 12.1 Sequence data and RNNs: recurrent cells, backpropagation through time, vanishing gradients, many-to-one and many-to-many tasks
- 12.2 LSTM and GRU: gates and cell state, why they remember longer, bidirectional and stacked networks, packing variable-length sequences in PyTorch
- 12.3 Word embeddings: one-hot vs dense vectors, word2vec (skip-gram, negative sampling) and GloVe intuition, analogies and their limits, subword tokens as the bridge to transformers
- 12.4 Seq2seq and attention: encoder-decoder models, teacher forcing, the fixed-vector bottleneck, additive and dot-product attention, alignment heatmaps, greedy vs beam search
- Lab: "Character-level name generator": an LSTM trained on Nukkad product names with temperature sampling, compared with a bigram baseline; done when the LSTM beats the baseline's validation loss by the stated margin and samples are generated

#### M13 · Transformers from scratch: build a small GPT (8 sessions)

Builds every part of a decoder-only transformer by hand, then trains one.

- 13.1 Self-attention from scratch: queries, keys and values as learned projections, scaled dot-product attention, why divide by the square root of the key dimension, causal masking, attention as weighted averaging
- 13.2 Multi-head attention and positions: heads as parallel subspaces, the output projection, tensor shapes at every step, sinusoidal, learned and rotary (RoPE) positions
- 13.3 The transformer block and GPT: pre-norm blocks with layer norm, residuals and MLPs, token and position embeddings, weight tying, the language-model head, parameter counts
- 13.4 Training and sampling a small GPT: character or BPE tokenisation, next-token cross-entropy, context-window batching, AdamW with warm-up and cosine decay, temperature and top-k sampling, overfitting a tiny corpus
- 13.5 Making transformers efficient: the KV cache, `scaled_dot_product_attention` and flash attention, grouped-query attention, mixture-of-experts, scaling laws in brief, encoder, decoder and encoder-decoder models compared
- Lab: "Attention from scratch": implement scaled dot-product and multi-head attention with masking, tested against `torch.nn.functional.scaled_dot_product_attention`; done when outputs match within tolerance for random shapes and masks
- Lab: "Tiny GPT" (P3): train a GPT of a few million parameters on a small public-domain corpus or the Nukkad catalogue on Colab, Kaggle or CPU; done when validation loss is below the target, samples are generated, and an ablation table (layers, heads, context length) is produced

#### M14 · NLP with Hugging Face (7 sessions)

Moves from hand-built models to fine-tuning pretrained encoders, the everyday NLP job.

- 14.1 The Hugging Face ecosystem: the Hub, model cards and licences, `transformers` 5 (redesigned tokenisers, `AutoModel` classes), `datasets`, `pipeline` for quick baselines, pinning model revisions
- 14.2 Encoder models: masked-language pre-training, `[CLS]` vs mean pooling, multilingual and Indian-language encoders, choosing by language coverage, size and licence
- 14.3 Fine-tuning an encoder for classification: truncation and padding, the classification head, `Trainer` or a plain PyTorch loop, learning rate and epochs, class weights, early stopping
- 14.4 Evaluating NLP models: macro-F1, per-class and per-language slices (English, Hindi, Hinglish), confusion analysis, calibration, a TF-IDF plus logistic-regression baseline as the bar to beat
- 14.5 Efficient NLP in practice: distillation, LoRA for encoders, quantisation, ONNX export and CPU latency, when a small encoder beats calling an LLM (LLM application engineering belongs to the Generative AI and LLM Engineering course)
- Lab: "Hinglish intent classifier" (P3): fine-tune a multilingual encoder on Nukkad store-owner messages and compare it with the TF-IDF baseline; done when macro-F1 meets the target overall and in each language slice and CPU latency is reported
- Checkpoint: Phase 4 mixed test, then a practical: implement masked self-attention from memory with tests, then explain a fine-tuning results table in 45 minutes

#### M15 · Recommender systems (6 sessions)

Teaches the two-stage structure behind most product recommendations and how to evaluate it honestly.

- 15.1 Framing recommendations: explicit vs implicit feedback, the user-item matrix, candidate generation vs ranking, neighbourhood methods, popularity and recency baselines
- 15.2 Matrix factorisation and embeddings: latent factors, ALS for implicit data, BPR, cold start, adding content features, item embeddings as reusable representations
- 15.3 Two-tower retrieval and learning to rank: two-tower models, negative sampling, approximate nearest-neighbour retrieval, pointwise, pairwise and listwise ranking, LightGBM's ranker, business rules and diversity
- 15.4 Evaluating recommenders: time-based splits, recall@k, NDCG and MAP, coverage and popularity bias, why offline and online results disagree, A/B tests with guardrail metrics
- Lab: "Restock recommendations" (P4): a popularity baseline, ALS and a two-tower model for what each store should restock, with a time-based split; done when the best model beats popularity on recall@10 and NDCG@10 by the stated margin and coverage is reported

#### M16 · Time-series forecasting (6 sessions)

Forecasts demand with time-correct evaluation, where most beginners leak the future.

- 16.1 Time-series structure and baselines: trend, seasonality, holidays, autocorrelation, stationarity, decomposition, naive and seasonal-naive baselines, exponential smoothing and ARIMA intuition
- 16.2 Machine learning for forecasting: lag and rolling features, a festival calendar (Diwali, Ganesh Chaturthi, Eid, Pongal), monsoon effects, global LightGBM models across many series, hierarchical forecasts as awareness
- 16.3 Deep and pretrained forecasters: sequence models, N-BEATS and temporal fusion transformers in brief, pretrained time-series foundation models as awareness, when they beat a tuned boosting model
- 16.4 Backtesting and uncertainty: rolling-origin evaluation, MAE, RMSE, MAPE, sMAPE and MASE, prediction intervals and quantile loss, forecast bias, judging a forecast by the decisions it drives
- Lab: "Festive demand forecasting" (P4): seasonal naive, exponential smoothing and a LightGBM global model with holiday features for daily SKU demand per city; done when the model beats seasonal naive on MASE in every backtest fold, including the Diwali weeks

#### M17 · ML system design, responsible ML and experiment hygiene (7 sessions)

Connects models to products and people: framing, production data, fairness and honest reporting.

- 17.1 Problem framing and metrics: business goal to ML task to offline metric, when not to use ML, online A/B tests as the final judge (a refresher; depth in the Data Science and Statistics course), guardrail metrics
- 17.2 Data and features in production: label sources and delays, feedback loops, training-serving skew, point-in-time correct features, data-quality checks, feature stores as awareness (depth in the MLOps and ML Platform Engineering course)
- 17.3 Serving and monitoring overview: batch vs online prediction, latency budgets, model size, ONNX and `torch.export`, shadow and canary releases, data drift vs concept drift, retraining triggers
- 17.4 Responsible ML: sources of bias, fairness metrics (demographic parity, equalised odds, calibration within groups) and why they conflict, mitigation before, during and after training, Fairlearn, model cards and datasheets, privacy basics under India's DPDP Act and GDPR
- 17.5 Experiment hygiene: seeds and configs, experiment tracking (MLflow as awareness), data and code versions, ablations, comparing models with confidence intervals, reporting negative results honestly
- Lab: "Pay-later fairness audit and model card" (P1): measure the default model's error rates and calibration across city tiers and a synthetic protected attribute, try one mitigation and write a model card; done when the report shows the metrics, the trade-off chosen and the reasoning

#### M18 · Capstone and interview readiness (7 sessions)

Turns the work into a portfolio and practises the rounds ML candidates face.

- 18.1 The ML system design interview: a method (clarify, metrics, data, features, model, evaluation, serving, monitoring) with worked designs for delivery-time prediction and fake-order detection
- 18.2 ML breadth and depth rounds: rapid-fire fundamentals, whiteboard derivations (logistic-regression gradient, softmax cross-entropy, backpropagation, attention shapes), project depth questions
- 18.3 ML coding rounds: k-means, logistic regression, kNN, a decision-tree split, AUC and attention from scratch in NumPy within 30 minutes; pandas manipulation tasks; reading and fixing a PyTorch loop
- 18.4 Projects and behavioural stories: presenting P1 to P4 with metrics and trade-offs; STAR stories (a leaky result caught, a model that did not ship, a disagreement about metrics); turning academic CV work into an industry story
- Lab: "Capstone release" (P4): combine forecasts and recommendations into a restock list per store, served from a FastAPI endpoint over batch-computed results, with a design document, monitoring plan and demo; done when the P4 release checklist is complete
- Lab: "Mock interview loop": an ML coding mock and an ML depth mock, both scored with the rubric; done when both are scored and the three weakest areas are linked to lessons
- Checkpoint: final mixed test (15 minutes) and a 45-minute ML system design mock interview scored with the rubric

### A7. Tools, environment and labs

| Tool | Guidance (verify at build time; values as of December 2026) |
|---|---|
| Python | 3.13 or 3.14 with `uv` (3.15.0 shipped on 9 October 2026; use it only once every lab dependency has wheels) |
| Notebooks | JupyterLab or VS Code notebooks inside WSL; Colab and Kaggle for GPU labs |
| Data and plotting | NumPy 2.5, pandas 3.x, Matplotlib; Polars as awareness |
| Classical ML | scikit-learn 1.10, XGBoost 3.x, LightGBM 4.7, CatBoost, imbalanced-learn, Optuna 5, SHAP, umap-learn, statsmodels, Fairlearn |
| Deep learning | PyTorch 2.16 (CPU wheel locally, CUDA on Colab and Kaggle, MPS on Apple Silicon), torchvision (now released on its own schedule), ONNX Runtime |
| NLP | Hugging Face `transformers` 5.x, `datasets`, `tokenizers` |
| Serving demo | FastAPI for the capstone endpoint (serving platforms belong to the MLOps course) |
| In-browser | Pyodide 314.x (CPython 3.14) on demand for NumPy, pandas and scikit-learn exercises |

Set-up (Windows 11 first): WSL 2 with the current Ubuntu LTS and a memory cap in `.wslconfig`; code and data in the Linux file system (`~/nukkad`), not `/mnt/c`; `uv` and Python inside WSL; JupyterLab started in WSL and opened in the Windows browser; the PyTorch CPU wheel from the official index. An NVIDIA GPU with CUDA on WSL is optional and never required. macOS: Homebrew and `uv`, PyTorch with the MPS back end. Linux: native. Show OS tabs only where commands differ.

GPU labs (M11 transfer learning, M13 Tiny GPT, M14 fine-tuning): Colab's free tier (usually a T4, no published quota, sessions of up to 12 hours) or Kaggle (two T4s, about 30 GPU hours a week, 12-hour sessions; P100s were retired on 15 September 2026; phone verification needed). Each GPU lab also ships a CPU-sized configuration that finishes on an 8 GB laptop, with the expected run time stated.

Cost guardrails: everything is free. Stop Colab and Kaggle sessions when done and save checkpoints to Drive or a Kaggle dataset; never expose a notebook server through a public tunnel; respect dataset and model licences. Paid Colab compute is optional and never assumed.

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/` (notebook plus `.py` modules), `solution/`, `pyproject.toml`, `uv.lock`, `verify.py` (pytest-based, ending in PASS or FAIL), `expected-output.txt` and a `colab/` variant with a GPU configuration. Seeds are fixed everywhere. Synthetic Nukkad data is produced by `labs/data/generate_nukkad.py` with a fixed seed and a documented generative process (true effects of rain, festivals and store size are known, so learners can check whether a model recovered them). Public datasets are fetched by scripts with checksums and licence notes; they are committed only if their licence allows redistribution.

In-browser execution: JavaScript widgets train tiny models offline. Small NumPy, pandas and scikit-learn exercises may use Pyodide loaded on demand under the Part B exception (stated as needing internet), with a downloadable script and pytest file as the offline alternative; nothing is marked passed unless code ran. PyTorch is not available in Pyodide, so PyTorch exercises run locally or on Colab, and the app shows recorded outputs from real runs, labelled with versions and date.

### A8. Interactive widgets for this course

1. Gradient-descent visualiser: contour plots of a convex bowl, a narrow ravine, a saddle and the Rosenbrock function. The learner sets the learning rate, momentum and optimiser (SGD, momentum, Adam), predicts whether the run converges, then plays, pauses or steps it; feedback explains divergence or zig-zagging. Real maths in JavaScript.
2. Regression and bias-variance playground: polynomial fits of degree 1 to 15 to noisy synthetic data with a ridge `alpha` slider; train and validation error curves update live, and "resample the data" shows variance across fits. Real computation in JavaScript.
3. Decision-boundary explorer: 2D datasets (moons, circles, XOR, blobs) with logistic regression, kNN, a decision tree, a small random forest, an RBF SVM and a small MLP; the learner adjusts hyperparameters and predicts the boundary shape. Real JavaScript implementations, with simplifications (for example the SVM solver) stated and outputs cross-checked against scikit-learn on fixed seeds.
4. Confusion-matrix and threshold tool: recorded predicted probabilities from the M5 churn model with a threshold slider; the confusion matrix, precision, recall, F1, the current point on ROC and PR curves, a calibration plot and the expected rupee value of 200 daily calls update live. Real recorded scores; metrics computed live.
5. k-means step-through: assign and update steps with random or k-means++ starts, elbow and silhouette charts, and failure cases (rings, uneven densities) with a DBSCAN comparison; the learner predicts each step's assignments before revealing them. Real algorithm in JavaScript.
6. Tiny neural-network playground: a 2D classification task; the learner chooses layers, neurons, activation, learning rate and L2 penalty, trains in the browser and watches the boundary, loss curve and per-neuron activation maps. Real training in JavaScript.
7. Backpropagation step-through: a small computational graph (a two-layer network on one example); the learner fills in each forward value and each local gradient before the reveal, and a numerical-gradient check confirms the result. Real arithmetic.
8. Convolution and filter visualiser: a small image with chosen kernels (edges, blur, sharpen) and learned filters recorded from the M11 CNN; stride and padding controls show the output-size formula and feature maps. Real convolution in JavaScript; learned filters recorded from a real run.
9. Attention heatmap explorer: attention weights recorded from the M13 Tiny GPT and from a small pretrained encoder for sample English, Hindi and Hinglish sentences; the learner picks a layer and head, toggles the causal mask and answers "which token does this head attend to?". Recorded real weights; the widget notes that attention weights are not explanations.
10. Loss-curve diagnosis gallery: recorded training and validation curves from real runs with planted problems (overfitting, learning rate too high or too low, missing `zero_grad`, leakage, a bad shuffle); the learner diagnoses each and gets the evidence and the fix. Recorded real runs.

### A9. Portfolio projects

All four use Nukkad Supply data, so together they read as one company's ML work across tabular data, vision, language and decisions.

#### P1 · Store churn and pay-later risk (M3 to M8, M17)

- Problem and features: the retention team can call 200 stores a day, and the credit team must approve pay-later limits fairly. Build two tabular models with leakage-safe time splits, a logistic baseline, tuned gradient boosting, calibration, a cost-based threshold, SHAP explanations, a fairness audit and model cards. Stack: pandas 3, scikit-learn 1.10, LightGBM or CatBoost, Optuna, SHAP, Fairlearn.
- Acceptance: PR-AUC beats the logistic baseline by the stated margin on an out-of-time test; expected calibration error below 0.05; the threshold's expected rupee value with bootstrap intervals; a fairness report across city tiers and the synthetic protected attribute; one command reproduces every number. Stretch: survival-style time-to-churn, monotonic constraints, conformal prediction sets.
- Publish: README (problem, data, split design, results, threshold, fairness, limitations), a pipeline diagram, model cards, notebooks plus a tested package.
- Resume bullets: "Built a churn early-warning model on [N] stores that lifted PR-AUC from [A] to [B] over a logistic baseline on an out-of-time test, worth ₹[X] a month at a 200-call daily budget." / "Audited a credit-risk model for fairness across [N] groups and reduced the equalised-odds gap from [A] to [B] at a cost of [C] AUC points."

#### P2 · Shelf-scan product recogniser (M9 to M11)

- Problem and features: field agents photograph shelves to check which products a store stocks. Build a from-scratch CNN baseline and a fine-tuned pretrained backbone with augmentation, per-class evaluation, Grad-CAM, an error analysis by lighting and angle, ONNX export and a CPU latency benchmark. Stack: PyTorch 2.16, torchvision, ONNX Runtime, Colab or Kaggle.
- Acceptance: held-out top-1 accuracy and per-class recall at or above the stated targets; no near-duplicate leakage (checked by perceptual hashing); CPU latency at batch size 1 reported; a documented list of failure modes. Stretch: a pretrained detector for multiple products per photo, quantisation with measured accuracy loss.
- Publish: README with metrics, confusion matrix, Grad-CAM examples, failure cases, latency table and a short demo.
- Resume bullets: "Fine-tuned a [backbone] on [N] product images to [X]% top-1 accuracy, up from [Y]% for a from-scratch CNN, with per-class recall of at least [Z]%." / "Exported the model to ONNX and cut CPU inference to [X] ms per image, with failure analysis across lighting and camera angle."

#### P3 · Tiny GPT and the Hinglish intent classifier (M12 to M14)

- Problem and features: show transformer understanding from the ground up, then apply it. Build a GPT from scratch (attention, blocks, training loop, sampling) with an ablation study, and fine-tune a multilingual encoder that routes store-owner messages into intents, beating a TF-IDF baseline. Stack: PyTorch, Hugging Face `transformers` 5 and `datasets`.
- Acceptance: attention matches PyTorch's reference within tolerance; the GPT's validation loss is below target with an ablation table; the classifier's macro-F1 meets the target overall and in each language slice; CPU latency reported. Stretch: RoPE and grouped-query attention in the GPT, distilling the encoder into a smaller one.
- Publish: README with architecture diagrams, loss curves, samples, ablations, slice metrics and an explanation of every tensor shape.
- Resume bullets: "Implemented a decoder-only transformer from scratch in PyTorch ([N]M parameters), reaching validation loss [X] and documenting [N] ablations." / "Fine-tuned a multilingual encoder for Hinglish intent routing to [X] macro-F1, [Y] points above a TF-IDF baseline, with per-language evaluation."

#### P4 · Capstone: Nukkad restock (M15 to M18)

- Problem and features: tell each store what to restock before demand peaks. Combine a festival-aware demand forecast (global LightGBM with holiday features and rolling-origin backtests) with a restock recommender (popularity, ALS and two-tower), produce a ranked restock list per store, and serve batch-computed results from a FastAPI endpoint, with an ML system design document, a monitoring plan and an A/B test plan.
- Acceptance: the forecast beats seasonal naive on MASE in every backtest fold, including Diwali weeks; the recommender beats popularity on recall@10 and NDCG@10 by the stated margin; the end-to-end pipeline reruns from raw data with one command; the release checklist (README sections, diagrams, design document, demo, known limitations) is complete. Stretch: prediction intervals feeding order quantities, cold-start handling for new stores.
- Publish: README, architecture and data-flow diagrams, the design document, backtest and offline-evaluation reports, a 5-minute demo video.
- Resume bullets: "Built a festival-aware demand forecast for [N] SKU-city series that cut MASE by [X]% against seasonal naive across [N] backtest folds, including Diwali." / "Designed a two-stage restock recommender that raised recall@10 from [A] to [B] over popularity, served as a batch-scored API."

### A10. Interview preparation

Question bank: at least 200 original questions, each with a model answer (with the derivation or code where relevant), why it works, two follow-ups, difficulty, type (concept, derivation, coding, debugging, design, behavioural) and "how often asked" from recent reports.

| Category | Count |
|---|---|
| Maths for ML (linear algebra, calculus, probability, statistics) | 18 |
| ML foundations (bias-variance, splits, cross-validation, leakage) | 16 |
| Linear and logistic regression, regularisation | 16 |
| Trees, ensembles and boosting (with kNN and SVM) | 18 |
| Metrics, calibration and thresholds | 16 |
| Features, imbalance, tuning and interpretability | 14 |
| Unsupervised learning | 12 |
| Neural networks, backpropagation and training | 20 |
| CNNs and computer vision | 14 |
| Sequences, attention and transformers | 16 |
| NLP with Hugging Face | 8 |
| Recommenders and time series | 10 |
| ML system design (full designs) | 10 |
| Responsible ML and experiment hygiene | 6 |
| Behavioural and project stories | 6 |

#### Must-include questions

1. Explain the bias-variance trade-off with an example. How do learning curves tell you which problem you have?
2. What is data leakage? Give three examples and show how a pipeline prevents them.
3. How do you split data when there is time dependence or many rows per customer?
4. Derive the gradient of binary cross-entropy for logistic regression.
5. Why does minimising MSE correspond to maximum likelihood under Gaussian noise?
6. L1 vs L2 regularisation: geometry, sparsity and when to use each. What does `alpha` mean in scikit-learn's `LogisticRegression` since version 1.10?
7. How does a decision tree choose a split? Compare Gini impurity and entropy.
8. How do random forests and gradient boosting reduce error differently?
9. What are the practical differences between XGBoost, LightGBM and CatBoost?
10. When would you still use kNN or an SVM, and what preprocessing do they need?
11. Precision or recall: which matters most for fraud detection, churn calls and medical screening?
12. Why can ROC-AUC look good on imbalanced data when PR-AUC does not?
13. What is calibration, how do you measure it, and how do you fix it?
14. How do you choose a classification threshold from business costs?
15. How would you handle a 1-in-500 class imbalance?
16. How does target encoding leak, and how do you do it safely?
17. How does Bayesian optimisation with TPE differ from grid and random search?
18. What do SHAP values mean, and what are their pitfalls?
19. Explain k-means and its assumptions. How do you choose k, and when does DBSCAN work better?
20. Explain PCA through SVD. When are t-SNE or UMAP appropriate, and what can't you read from their plots?
21. Walk through backpropagation for a two-layer network.
22. Why do networks need non-linear activations? Compare ReLU, GELU and sigmoid.
23. SGD, Adam and AdamW: what does decoupled weight decay change?
24. What causes vanishing and exploding gradients, and how do initialisation, normalisation and residual connections help?
25. How do batch norm and layer norm behave differently at training and inference time?
26. Your training loss will not decrease, or it suddenly spikes. How do you debug it?
27. How does a convolution layer work? Compute its output size and parameter count.
28. How does transfer learning work, and how do you decide what to freeze?
29. How do object detectors work at a high level? Explain IoU, non-maximum suppression and mAP.
30. Why did transformers replace RNNs for most sequence tasks?
31. Explain scaled dot-product attention. Why divide by the square root of the key dimension, and what does the causal mask do?
32. What do positional encodings do? Compare sinusoidal, learned and rotary encodings.
33. BERT vs GPT: architecture, training objective and typical uses.
34. How would you evaluate a recommender offline, and why can offline and online results disagree?
35. How do you backtest a forecasting model, and which error metric would you report?
36. Design an ML system that predicts delivery time for a quick-commerce company.
37. Which fairness metrics would you check for a credit model, and what trade-offs appear?

Scenario and troubleshooting drills (timed, with model answers): a churn model scores 0.99 AUC (a leaked post-churn feature); a model that won offline loses online (training-serving skew or a feedback loop); loss turns into NaN after a few hundred steps (learning rate, fp16 overflow, a log of zero); validation accuracy swings between runs (a tiny unstratified validation set); CNN accuracy drops on photos from a new phone model (distribution shift); the fine-tuned encoder is strong in English and weak in Hinglish (an unbalanced slice); the forecast fails in Diwali week (no holiday features, a leaky split); the recommender only shows best-sellers (popularity bias, no coverage metric); SHAP ranks a feature highly but dropping it improves the model (correlated features); a fairness audit shows a gap in false-negative rates (different base rates and one shared threshold).

Coding exercises: in NumPy, implement linear regression with gradient descent, L2-regularised logistic regression, k-means, kNN, a decision-tree split finder, stable softmax with cross-entropy, backpropagation for a two-layer MLP, AUC by ranking and multi-head attention; in pandas, time-window features and leak-free joins; in PyTorch, a training loop from a blank file, a custom `Dataset`, and a buggy loop to fix.

Mock-interview formats:

| Format | Length | Structure |
|---|---|---|
| ML system design | 45 min | Clarify (5), metrics and data (10), features and model (10), evaluation and A/B plan (8), serving and monitoring (7), wrap-up (5) |
| ML breadth rapid-fire | 20 min | 12 questions across the course, with follow-ups on weak answers |
| ML depth | 30 min | One project or topic probed down to the maths ("derive it", "what if the data doubled?") |
| ML coding | 45 min | Implement one algorithm from scratch with tests, or a pandas task, explaining choices aloud |
| Behavioural | 20 min | Three STAR stories tied to the projects |

Rubric: score 1 to 4, with written anchors, on problem framing, data and leakage awareness, modelling choices, evaluation rigour, mathematical correctness, code quality, production awareness and communication; pass at an average of 3 with no 1s. Results feed the weakest areas on the Progress screen.

Certification (optional): no certification is required for ML-engineer roles; interviews test skills and projects. Cloud ML certifications fit better after the MLOps and ML Platform Engineering course, which maps them in depth: the Google Cloud Professional Machine Learning Engineer (exam guide dated 1 June 2026, updated for the move from Vertex AI to the Gemini Enterprise Agent Platform) and AWS's Machine Learning Engineer – Associate (the last day for MLA-C01 is 13 January 2027; its updated version has taken registrations since 1 September 2026). This course offers only a one-page map from those exams' ML-concept topics to its lessons, and no practice exam.

### A11. Running scenario, look and extras

Scenario: Nukkad Supply, a fictional B2B platform that supplies about 12,000 neighbourhood kirana stores in Pune, Bengaluru, Hyderabad and Jaipur with groceries and daily essentials. Consistent data: store IDs like `NK-PNQ-04217`, SKUs like `NK-SKU-1042` (toor dal 1 kg, ₹165, illustrative), orders with timestamps, values in rupees and payment by UPI, cash or pay-later; deliveries with distance, rain and traffic; store-owner messages in English, Hindi and Hinglish; a festival calendar (Diwali, Ganesh Chaturthi, Eid, Pongal, Holi); shelf photos from a licensed public dataset mapped to Nukkad SKUs. Recurring people: Lakshmi, who owns a store in Kothrud (Pune); Imran, the Hyderabad sales lead; and Neha, the analyst who asks the awkward questions. All data is synthetic or from licensed public datasets, generated by a documented seeded script, and never presented as real people or businesses. The story escalates: messy data on day one (M1), a suspiciously perfect churn model (M3), the retention team's call budget (M5), pay-later losses (M6, M7), sales territories (M8), the shelf-scan app for field agents (M11), a flood of Hinglish support messages (M14), restock suggestions (M15), the Diwali demand spike (M16) and a review by the risk committee (M17).

Look: accent `#b45309` (amber) with a soft tint such as `#fffbeb`, and lighter tuned ambers for the dark theme so text and buttons pass contrast checks. Motif: contour lines, as on a loss surface, used in icons, section headers and progress rings. Diagrams use circles for neurons, rounded boxes for layers, arrows for data flow and dashed arrows for gradients, and grids for matrices with their shapes always labelled.

Cheat sheets: NumPy and pandas 3; linear algebra and calculus rules; probability distributions; losses and their gradients; the scikit-learn estimator API and the 1.10 changes; metric formulas; cross-validation splitters; boosting parameter names across XGBoost, LightGBM and CatBoost; Optuna; SHAP; clustering and dimensionality reduction; the PyTorch training loop; optimisers and schedules; CNN output-size formulas; transformer tensor shapes; Hugging Face fine-tuning; recommender and forecasting metrics; an ML system design template; fairness metrics. Glossary: at least 150 terms, with US spellings as search aliases.

Extra pages: a visual maths index linking each formula to where it is used; a paper corner with short original summaries of and links to key papers (backpropagation, dropout, batch norm, Adam, ResNet, XGBoost, "Attention Is All You Need", BERT); a version matrix with check dates; migration notes for scikit-learn 1.10 (`alpha` instead of `C`) and pandas 3 (Copy-on-Write, `str` dtype); printable checklists for model evaluation and ML system design.

### A12. Verify at build time

1. Python support across the stack: 3.15.0 shipped on 9 October 2026, NumPy 2.5 lists 3.12 to 3.14 (with 3.15 support starting from Python 3.15's release candidates), and scikit-learn 1.10 supports 3.12 to 3.15; confirm wheels for PyTorch, XGBoost, LightGBM, CatBoost, SHAP and umap-learn before choosing the lab version.
2. PyTorch 2.16 (GA 16 December 2026): install commands for CPU, CUDA and Apple MPS; torchvision's separate release schedule; `torch.compile` and `torch.export` behaviour under WSL 2.
3. scikit-learn 1.10 (9 December 2026): `alpha` replaces `C` in `LogisticRegression` (`C` deprecated, removal planned for 1.14), `alphas` replaces `Cs` in `LogisticRegressionCV`, `solver="auto"`, native categorical support in trees and forests, metadata-routing auto-requests (still experimental), `Pipeline` transforming `X_val`; any 1.11 changes.
4. pandas 3.x (3.0.0 on 21 January 2026; 3.1.x current): Copy-on-Write as the only mode, the default `str` dtype, inferred datetime resolution; NumPy 2.5's expired deprecations.
5. Boosting libraries: the current XGBoost 3.x minor (the CLI was removed in 3.2), LightGBM 4.7, CatBoost's current version, and their scikit-learn API parameter names.
6. Optuna 5.0 (7 September 2026) defaults (multivariate TPE and the constant-liar strategy on by default), optuna-integration 5.0, and SHAP's compatibility with XGBoost 3 and NumPy 2.5.
7. Pyodide: 314.0.8 is stable (CPython 3.14); builds for 3.15 exist but pandas was not yet available for them in December 2026; check package versions, download size and first-load time.
8. Free GPU rules: Kaggle (two T4s only since 15 September 2026, about 30 GPU hours a week, 12-hour sessions, phone verification) and Colab's free tier (usually a T4, no published quota, up to 12 hours).
9. Hugging Face: the `transformers` 5.x APIs used in M14 (tokeniser redesign, `Trainer`), `datasets`, and the licences of the chosen multilingual or Indian-language encoder.
10. Dataset licences: the grocery-product image dataset (M11), the 10-class image dataset, the public-domain text corpus (M13) and any Indian-language text; commit data under `labs/` only where redistribution is allowed, otherwise use download scripts with checksums.
11. torchvision's pretrained-weights API and the detection and segmentation models used in M11; ONNX Runtime and the ONNX opset for exports.
12. Versions of Fairlearn, umap-learn, statsmodels and imbalanced-learn, and the names of time-series foundation models mentioned as awareness in M16.
13. Certification facts: the Google Cloud PMLE exam guide (dated 1 June 2026) and the AWS MLA-C01 replacement's exam code and dates (last day for MLA-C01: 13 January 2027).
14. TorchServe's maintenance status and current serving options named in 17.3 (awareness only; depth in the MLOps course).

### A13. Course-specific acceptance checks

- [ ] Every scikit-learn example targets 1.10 and uses `alpha`, not `C`, in `LogisticRegression`; `C` appears only in a box labelled "Before scikit-learn 1.10"; every pandas example runs under pandas 3 Copy-on-Write with no chained-assignment warnings.
- [ ] Every from-scratch implementation (linear and logistic regression, k-means, the MLP's backpropagation, attention) has a test comparing it with the scikit-learn or PyTorch version within a stated tolerance, and the example runner executes it.
- [ ] Every GPU lab runs on Colab and on Kaggle's free tier within its stated time and has a CPU-sized configuration that finishes on an 8 GB laptop; measured run times are published in `QA-REPORT.md`.
- [ ] The Nukkad generator is seeded and documented; planted leaks, imbalance and data-quality issues are listed in an instructor note, and `verify.py` checks that the learner found them.
- [ ] Widgets that train models in the browser (neural-network playground, k-means, decision boundaries, bias-variance) agree with Python reference runs on fixed seeds, and the attention explorer and loss-curve gallery use recordings under `research/recordings/` that one script regenerates.
- [ ] Pyodide exercises never report "passed" unless the code ran; offline, each offers a downloadable script with pytest checks.
- [ ] The interview bank meets the A10 category counts and includes all 37 must-include questions, each with a model answer, a derivation or code where relevant, and two follow-ups.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `ml-deep-learning-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
- Everything is inline: HTML, CSS, JavaScript, SVG icons, diagrams and fonts. Use the system font stack, or embed subset WOFF2 files of open-licensed fonts (for example Inter and JetBrains Mono, SIL Open Font License) as base64, with the licence notice in a comment.
- No network requests at runtime: no CDNs, web fonts, analytics or trackers. Enforce this with a Content-Security-Policy `<meta>` tag. Links to official documentation are ordinary links that open in a new tab (`rel="noopener noreferrer"`).
- One allowed exception: a large in-browser runtime that cannot reasonably be embedded (for example Pyodide to run Python). Load it only after the learner presses a clearly labelled button, say that it needs internet, allow only that origin in the CSP, and always offer an offline alternative (copyable commands or a downloadable script). Never mark an exercise as passed unless real code actually ran.
- Starter files for labs (code, configs, datasets) are downloadable from the page (individual files, or a `.zip` generated in the browser) and are also committed under `labs/` in the repository.
- Size: aim for under 3 MB and never exceed 8 MB. Report the final size.
- Build from source. Keep content as structured data (`src/content/*.js` or JSON) separate from the app shell (`src/app/`, `src/styles.css`, `src/template.html`). Write a build script (Node.js 20+ or Python 3.10+, no paid services) that validates the content and inlines everything into the single HTML file. Never hand-edit the generated file.

### B2. Screens and navigation

Use hash routes (for example `#/today`, `#/learn/m3/l2`) so that the back button, reloads and bookmarks work.

| Screen | What it contains |
|---|---|
| Welcome (first run) | Name (default "Purvam"), start date (default today), pace, optional target date, and an optional placement check per module ("I already know this: test me"). Everything can be changed later in Settings. |
| Today | Day number and date, current phase and module, the session(s) due today at the chosen pace, due reviews (flashcards and retries), streak with a "never miss twice" rule, minutes logged today, a **Start session** button and a two-line end-of-day note. |
| Session | Opens from Today: the steps of the current session as a checklist (read, try, lab, quiz, review), a focus timer, and **Finish session**, which logs the minutes and moves the plan forward. |
| Plan | Phases → modules → sessions with status, projected dates, milestones and the projected finish date. A month calendar (done, partial, missed, rest, today) on wide screens and an agenda list on phones. |
| Learn | Modules and lessons in the lesson anatomy (B4), with per-module progress. |
| Practice | Labs, exercises, module quizzes, weekly mixed quizzes, flashcard review and scenario drills. |
| Projects | Portfolio projects with milestones, acceptance checklists, a scoring rubric, a README template and resume-bullet templates. |
| Interview | Question bank with filters (module, type, difficulty, how often it is asked), model answers, follow-ups, a timed mock-interview mode with a self-scoring rubric, and behavioural (STAR) story prompts tied to the projects. |
| Reference | Printable cheat sheets, a glossary, and a command or API quick reference. |
| Progress | Overall and per-module completion, mastery (quiz accuracy and flashcard retention), hours logged, a 12-week activity heatmap, the weakest areas with links to fix them, and certification readiness where relevant. |
| Notes | All lesson notes in one searchable place, exportable as Markdown. |
| Settings | Profile, pace, theme, text size, reduced motion, revision mode, backup and restore, notes export, optional calendar (`.ics`) export, print, reset, and a **Versions & sources** page. |

- Global search (`/` or `Ctrl/⌘ + K`) across lessons, questions, glossary terms and commands, with keyboard navigation of the results.
- Layout: from 1024 px, a left sidebar with modules, lessons and progress, plus an optional "On this page" list on the right; from 641 to 1023 px, a collapsible sidebar; up to 640 px, a top bar and a bottom tab bar (Today, Learn, Practice, Progress, More) with a "More" sheet.
- Reopening the file returns to the last screen and scroll position.

### B3. The plan and the pace

- The plan is an ordered queue of sessions of about 45–60 minutes each (lesson, lab, quiz, review, project work, mock interview). Calendar dates are projections from the pace, so a missed day never breaks the plan: Today shows the next unfinished session.
- Pace presets: **Light**, **Standard** (the default, defined in the course section) and **Intensive**, plus **Custom** (sessions per weekday and per weekend day, and rest days). Changing the pace recalculates projected dates and the finish date immediately.
- After missed days, show a short "Welcome back" card: continue from the next session, mark the missed days as rest, or start with a 15-minute catch-up review.
- Build in a review session every week (mixed quiz, due flashcards, the weakest topic) and a checkpoint at the end of every phase (a mixed test plus a practical task). Finishing a checkpoint marks the phase complete.
- Nothing is locked. The learner can open any lesson at any time.

### B4. Lesson anatomy

Every lesson has these parts in this order. A part can be short; it cannot be missing.

1. **Header:** number, title, minutes, a label (Core, High priority or Good to know), prerequisites and a **Mark complete** button.
2. **In simple words:** two to four sentences without jargon.
3. **Real-world analogy:** one short paragraph, plus one sentence on where the analogy stops being accurate.
4. **How it works:** the precise technical explanation, with a labelled inline-SVG diagram wherever a picture helps (architecture, flow, state, memory, timeline).
5. **Worked example:** code, configuration or commands with a copy button, and the real output shown separately. Use tabs for variants (for example two versions, or Windows and macOS).
6. **Try it:** one or more short active tasks (predict the output, fill the blank, fix the bug, put the steps in order, write the command, choose the design). The learner commits an answer before the reveal. Check automatically wherever a real check is possible.
7. **Common mistakes:** the misconceptions and bugs learners really make, each with its fix.
8. **In production:** how teams use it at work: trade-offs, performance, cost and security.
9. **Go deeper (optional):** collapsed by default; detail for follow-up questions.
10. **Say this in the interview:** a 30–45 second spoken answer, plus two likely follow-up questions with short answers.
11. **Quick recall:** one line, plus 2–4 flashcards that join the review deck when the lesson is marked complete.
12. **Official references:** 1–3 links to primary documentation.

Each module also has: an introduction, "By the end of this module you can" objectives, at least one hands-on lab, a quiz, a one-screen summary and a cheat sheet. The course section may define extra page types (for example design walkthroughs or problem pages); use them in addition to the lesson anatomy.

Unless the course section says otherwise: 10–15 quiz questions per module, 2–4 flashcards per lesson, at least 150 interview questions, and a glossary of at least 80 terms.

### B5. Practice, feedback and learning science

- **Retrieval first.** Every lesson ends with three quick questions; every module ends with a quiz (single answer, multiple answer, ordering, matching, and short typed answers with tolerant matching). Every option has an explanation of why it is right or wrong. **Retry incorrect** re-asks only the misses. Weekly mixed quizzes interleave earlier modules.
- **Spaced review.** Flashcards use a documented scheduler (SM-2-lite, or Leitner boxes at 1, 3, 7, 16 and 35 days) with Again, Hard, Good and Easy ratings. Due cards appear on Today. Cards come from lessons, from wrong quiz answers (one click: "Make a card") and from the learner.
- **Less help as skill grows.** Worked examples first, then partly completed examples, then independent tasks.
- **Hands-on labs** run on the learner's machine (see the course section). Each lab has: goal, setup, numbered steps with exact commands, expected output, a verification step, fixes for the three most likely failures, clean-up (with cost warnings for anything in the cloud) and one reflection question.
- **Simulators and visualisers** where they teach better than text (the course section lists them). Each has play, pause, step, reset and speed controls, works with the keyboard, has a reduced-motion mode, and explains every step in words.
- **Honest checking.** When a task cannot be checked automatically, show a self-check list and a model answer, and label the result "Self-checked".
- **Revision mode** (a ⚡ toggle) hides long explanations and shows only interview answers, traps, key tables, quick recalls and cheat sheets, for the last days before an interview.
- **Focus timer:** 25 or 50 minutes plus a 5-minute break; the minutes are logged to the current session.

### B6. Saving progress

- Store everything in `localStorage` under one key, `ml-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
- Several local HTML files can share one storage area (Chrome treats all `file://` pages as one origin). Read and write only your own key, never clear other keys, and keep the stored data compact (under about 500 KB after months of use). Handle a full quota (`QuotaExceededError`) with a clear message and an export prompt.
- Save on every change (debounced by about 300 ms) and on `visibilitychange` and `pagehide`. Include a migration function for future schema versions. If stored data cannot be parsed, keep a raw copy, start fresh and offer to download the raw copy.
- If storage is blocked (private windows, some `file://` setups), show a clear banner, keep working in memory, and remind the learner to export before closing.
- **Export progress (.json)** and **Import progress** with validation, a summary of what will change, a choice of Replace or Merge, and a safety copy that allows one undo.
- **Reset** requires typing `RESET`, offers a backup first, and can be undone once.
- Listen for the `storage` event so that two open tabs do not silently overwrite each other.
- Nothing leaves the device. No accounts, no analytics.

### B7. Look and feel

- Clean, modern and white by default, like a polished product rather than a document: white or near-white background, generous whitespace, near-black text, one accent colour (given in the course section) with a soft tint, 1 px light borders, soft shadows and 12–18 px corner radii. Adjust the accent's shades so that text and buttons pass contrast checks.
- Typography: the system UI stack or embedded Inter, with a monospaced font for code; base size 16–17 px, line height about 1.6, reading width about 70 characters, a clear heading scale, and tabular figures in statistics.
- A dark theme with its own tuned colours (not an inverted filter). Theme options: Light (default), Dark and System.
- Components: cards, badges, progress bars and rings, callouts (Tip, Watch out, Interview, In production), tabs, accordions, accessible dialogs and toasts, tables with sticky headers inside their own scroll container, terminal blocks that separate prompt, command and output, and code blocks with a small built-in syntax highlighter for the languages used (no external library), copy buttons and optional line highlights.
- Diagrams are inline SVG, labelled, follow the theme through CSS variables, stay readable at 320 px wide, and have a text description for screen readers.
- Motion: subtle (150–250 ms) and switched off under `prefers-reduced-motion`. A small, tasteful celebration when a module or phase is completed.
- Accessibility: WCAG 2.2 AA contrast in both themes; everything works with the keyboard; visible focus rings; a skip link; landmarks; correct ARIA for tabs, dialogs and accordions; labels on every input; information is never conveyed by colour alone; a text-size setting (S, M, L).
- Responsive at 320, 375, 390, 768, 1024, 1280 and 1920 px wide, with no page-level horizontal scrolling.
- Print: lessons, cheat sheets and the plan print cleanly (navigation hidden, collapsed sections expanded, page breaks between modules).
- Performance: render only the current view (no giant DOM), first paint in under 1 second on a mid-range laptop, interactions in under 100 ms, no layout shift.

### B8. Content quality

- **Correct and current.** Check versions, commands, flags, APIs, defaults, prices, free-tier limits and exam objectives against official sources at build time. List them on the **Versions & sources** page with the date each was checked. Do not rely on memory for anything in the course section's "Verify at build time" list.
- **Run what can run.** Execute every runnable example (code, commands, queries, configuration) in a real environment and show the real output. Label anything that was not executed "Illustrative (not run)".
- **Plain English.** Short sentences, one idea per paragraph, every term defined at first use, no filler and no hype. Mark simplifications as simplifications. Use British/Indian English spelling (practise, optimise, behaviour), as in the learner's other guides.
- **One running scenario.** Use the fictional scenario given in the course section throughout, so that examples build on each other. Use Indian context where it fits naturally (₹, UPI, Indian cities). Never make claims about real companies' internal systems.
- **Real interview material.** Base questions on recent question banks, official interview guides and credible interview reports, and explain why each model answer works.
- **Sources.** Each module ends with 2–5 authoritative references (official documentation, standard books, papers). Write original explanations: do not copy text from courses, books or problem sites, and link to practice problems instead of pasting their statements.
- **No placeholders.** Never ship "TODO", lorem ipsum, "coming soon" or stub lessons. If the whole scope cannot be built in one run, finish complete modules in order, ship those, and list exactly what remains in the README. Never pad with shallow content to look complete.

### B9. Testing before delivery

- A **content validator** that runs during the build and fails it when: a lesson is missing a part; an ID is duplicated; a session points at missing content; a quiz option lacks an explanation; a flashcard lacks a side; minutes do not add up to the stated totals; or placeholder text appears.
- An **example runner** that executes every runnable example and compares the result with what the page shows.
- **Browser tests** with Playwright (Chromium, plus WebKit where available): first-run setup; finish a lesson, reload, and it is still finished; a quiz attempt is saved; flashcard due dates move correctly; export, reset, then import restores everything; the storage-blocked banner appears when storage fails; navigation works at 1440×900 and 390×844; a keyboard-only path through a lesson and a quiz; zero console errors; zero network requests; and an axe-core scan with no serious or critical issues.
- **Screenshots** of Today, a lesson, a quiz, Progress and Settings, on desktop and phone, in light and dark themes, for visual review.
- **`QA-REPORT.md`**: what was tested, the results, the bugs found and fixed, and what was not tested.

### B10. Delivering it

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `ml-deep-learning-course` with no shared history (`git switch --orphan ml-deep-learning-course`), as the other guides in that repository do. Put `ml-deep-learning-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
- If you are not in a repository, deliver the HTML file together with its source folder.
- `README.md` explains: what the course is; how to open it (double-click on a laptop; on iPhone and iPad the Files preview does not run JavaScript, so open a hosted copy in Safari); where progress is stored and how to back it up; what needs internet, if anything; the versions covered; how to rebuild and test; and known limitations.

### B11. How to work

1. **Research first:** official documentation, exam guides, recent job postings for the target roles, and interview reports. Write `research/RESEARCH-NOTES.md` listing each source, its date, and what it changed in the course.
2. **Plan as data:** turn the syllabus in this prompt into structured data. You may reorder, merge or add lessons when your research shows a better path; record each change and its reason in the research notes. Keep the total within ±10% of the stated course length.
3. **Shell, then content:** build the app shell and components first, then write the content module by module, running the validator as you go.
4. **Verify:** test, fix, take screenshots, write the QA report, then deliver.
5. **Keep going:** do not stop to ask questions unless something is impossible. Make reasonable assumptions and list them in the README.

### B12. Definition of done

- [ ] One self-contained HTML file opens offline with no console errors and no network requests.
- [ ] Every module and lesson in the syllabus is fully written in the lesson anatomy, with no placeholders.
- [ ] Today, Session, Plan, Learn, Practice, Projects, Interview, Reference, Progress, Notes and Settings all work on a phone and on a laptop.
- [ ] Progress survives reloads; export, import, undo and reset work; blocked storage is handled.
- [ ] Quizzes, spaced flashcards, labs, simulators and mock interviews work as specified.
- [ ] Every runnable example was executed and shows real output; the rest are labelled "Illustrative (not run)".
- [ ] Both themes pass WCAG 2.2 AA contrast; keyboard and screen-reader basics work; the axe-core scan is clean.
- [ ] The Versions & sources page lists every source with the date it was checked.
- [ ] README, research notes, QA report and screenshots are committed, and the branch is pushed.
