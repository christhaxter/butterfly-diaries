# ============================================================
# Butterfly Diaries - Data Explorer
# 01: Read diary posts and extract YAML front matter
# ============================================================

# Required package
if (!requireNamespace("yaml", quietly = TRUE)) {
  stop("Package 'yaml' is required. Install it with install.packages('yaml').")
}

# Repository location
repo_dir <- getwd()
posts_dir <- file.path(repo_dir, "_posts")

if (!dir.exists(posts_dir)) {
  stop("Cannot find the _posts folder. Please run this script from the repository root.")
}

# Find Markdown posts
post_files <- sort(list.files(
  posts_dir,
  pattern = "\\.(md|markdown)$",
  recursive = TRUE,
  full.names = TRUE,
  ignore.case = TRUE
))

if (length(post_files) == 0) {
  stop("No Markdown posts were found in _posts.")
}

# ------------------------------------------------------------
# Extract YAML front matter from one post
# ------------------------------------------------------------

extract_frontmatter <- function(file) {
  
  content <- paste(
    readLines(file, warn = FALSE, encoding = "UTF-8"),
    collapse = "\n"
  )
  
  matches <- regmatches(
    content,
    regexec(
      "(?s)^---\\s*\\r?\\n(.*?)\\r?\\n---(?:\\r?\\n|$)",
      content,
      perl = TRUE
    )
  )[[1]]
  
  if (length(matches) == 0) {
    return(list(
      file = basename(file),
      path = file,
      metadata = NULL,
      error = "No valid YAML front matter found"
    ))
  }
  
  metadata <- tryCatch(
    yaml::yaml.load(
      matches[2],
      eval.expr = FALSE
    ),
    error = function(e) e
  )
  
  if (inherits(metadata, "error")) {
    return(list(
      file = basename(file),
      path = file,
      metadata = NULL,
      error = conditionMessage(metadata)
    ))
  }
  
  list(
    file = basename(file),
    path = file,
    metadata = metadata,
    error = NA_character_
  )
}

# ------------------------------------------------------------
# Read all posts
# ------------------------------------------------------------

post_data <- lapply(post_files, extract_frontmatter)

# ------------------------------------------------------------
# Basic validation
# ------------------------------------------------------------

post_errors <- vapply(
  post_data,
  function(x) !is.na(x$error),
  logical(1)
)

if (any(post_errors)) {
  problem_files <- vapply(
    post_data[post_errors],
    function(x) paste0(x$file, ": ", x$error),
    character(1)
  )
  
  stop(
    "Some posts could not be read:\n",
    paste(problem_files, collapse = "\n")
  )
}

# Objects made available to scripts 02 and 03:
#   repo_dir
#   posts_dir
#   post_files
#   post_data
#   extract_frontmatter
