# ============================================================
# Butterfly Diaries - Data Explorer
# 03: Build the Explorer JSON dataset
# ============================================================

# ------------------------------------------------------------
# Repository and script locations
# ------------------------------------------------------------

repo_dir <- normalizePath(
  getwd(),
  winslash = "/",
  mustWork = TRUE
)

script_dir <- file.path(
  repo_dir,
  "scripts",
  "data-explorer"
)

# Required packages
for (pkg in c("yaml", "jsonlite")) {
  if (!requireNamespace(pkg, quietly = TRUE)) {
    stop(
      "Package '", pkg,
      "' is required. Install it with install.packages('", pkg, "')."
    )
  }
}

# ------------------------------------------------------------
# Run the reading and validation scripts
# ------------------------------------------------------------

source(
  file.path(script_dir, "01_read_posts.R"),
  local = environment()
)

source(
  file.path(script_dir, "02_validate_data.R"),
  local = environment()
)

# ------------------------------------------------------------
# Read the Jekyll configuration
# ------------------------------------------------------------

config <- yaml::read_yaml(
  file.path(repo_dir, "_config.yml")
)

baseurl <- if (is.null(config$baseurl)) {
  ""
} else {
  sub("/$", "", config$baseurl)
}

# ------------------------------------------------------------
# Helper functions
# ------------------------------------------------------------

clean_date <- function(x) {
  
  if (is.null(x) || length(x) == 0) {
    return(NULL)
  }
  
  if (inherits(x, "Date")) {
    return(format(x, "%Y-%m-%d"))
  }
  
  if (inherits(x, "POSIXt")) {
    return(format(x, "%Y-%m-%d"))
  }
  
  as.character(x[[1]])
}


clean_effort <- function(x) {
  
  if (is.null(x)) {
    return(NULL)
  }
  
  as.list(x)
}


get_post_url <- function(metadata, file) {
  
  # Respect an explicitly specified permalink
  if (!is.null(metadata$permalink)) {
    
    permalink <- as.character(metadata$permalink)
    
  } else {
    
    # Jekyll configuration:
    # permalink: /:year/:month/:day/:title/
    
    post_date <- clean_date(metadata$date)
    
    if (is.null(post_date)) {
      stop("Missing post date: ", basename(file))
    }
    
    date_value <- as.Date(post_date)
    
    if (is.na(date_value)) {
      stop("Invalid post date: ", basename(file))
    }
    
    filename_slug <- tools::file_path_sans_ext(
      basename(file)
    )
    
    filename_slug <- sub(
      "^\\d{4}-\\d{2}-\\d{2}-",
      "",
      filename_slug
    )
    
    # Match Jekyll's default lowercase slug style
    filename_slug <- iconv(
      filename_slug,
      from = "UTF-8",
      to = "ASCII//TRANSLIT"
    )
    
    #filename_slug <- tolower(filename_slug)
    
    ffilename_slug <- gsub("[^A-Za-z0-9_-]+", "-", filename_slug)
    
    filename_slug <- gsub(
      "^-|-$",
      "",
      filename_slug
    )
    
    permalink <- paste0(
      "/",
      format(date_value, "%Y"),
      "/",
      format(date_value, "%m"),
      "/",
      format(date_value, "%d"),
      "/",
      filename_slug,
      "/"
    )
  }
  
  paste0(baseurl, "/", sub("^/", "", permalink))
}


build_species <- function(site) {
  
  species_names <- as.character(site$species)
  
  counts <- site$species_counts
  
  if (is.null(counts)) {
    counts <- list()
  }
  
  lapply(species_names, function(species_name) {
    
    count <- NULL
    estimated <- FALSE
    
    if (species_name %in% names(counts)) {
      
      entry <- counts[[species_name]]
      
      if (is.list(entry)) {
        
        count <- entry$count
        estimated <- isTRUE(entry$estimated)
        
      } else {
        
        count <- entry
      }
    }
    
    list(
      name = species_name,
      count = if (is.null(count)) NULL else as.numeric(count),
      estimated = estimated
    )
  })
}


build_site <- function(site, post_date) {
  
  site_date <- if (is.null(site$date)) {
    post_date
  } else {
    clean_date(site$date)
  }
  
  list(
    name = as.character(site$name),
    date = site_date,
    coverage = if (is.null(site$coverage)) {
      "full"
    } else {
      as.character(site$coverage)
    },
    species = build_species(site),
    effort = clean_effort(site$effort)
  )
}

# ------------------------------------------------------------
# Build individual post records
# ------------------------------------------------------------

posts <- lapply(post_data, function(post) {
  
  metadata <- post$metadata
  
  post_date <- clean_date(metadata$date)
  
  post_sites <- if (is.null(metadata$sites)) {
    list()
  } else {
    lapply(
      metadata$sites,
      build_site,
      post_date = post_date
    )
  }
  
  list(
    title = as.character(metadata$title),
    date = post_date,
    url = get_post_url(metadata, post$path),
    file = post$file,
    tags = if (is.null(metadata$tags)) {
      character(0)
    } else {
      as.character(unlist(metadata$tags))
    },
    effort = clean_effort(metadata$effort),
    sites = post_sites
  )
})


# ------------------------------------------------------------
# Read and validate species classification catalogue
# ------------------------------------------------------------

classification_file <- file.path(
  script_dir,
  "species-classification.csv"
)

if (!file.exists(classification_file)) {
  stop(
    "Species classification file not found: ",
    classification_file
  )
}

species_classification <- read.csv(
  classification_file,
  stringsAsFactors = FALSE,
  check.names = FALSE,
  na.strings = ""
)

# Required columns
required_columns <- c(
  "no",
  "species_name",
  "scientific_name",
  "category",
  "uk_status",
  "seen_uk",
  "seen_non_uk",
  "family",
  "sub_family"
)

missing_columns <- setdiff(
  required_columns,
  names(species_classification)
)

if (length(missing_columns) > 0) {
  stop(
    "Missing columns in species-classification.csv: ",
    paste(missing_columns, collapse = ", ")
  )
}

# Remove accidental whitespace from text fields
text_columns <- setdiff(
  required_columns,
  "no"
)

for (column in text_columns) {
  species_classification[[column]] <- trimws(
    species_classification[[column]]
  )
}

# Check for missing values
for (column in required_columns) {
  if (any(
    is.na(species_classification[[column]]) |
    species_classification[[column]] == ""
  )) {
    stop(
      "Missing values found in species-classification.csv column: ",
      column
    )
  }
}

# Check for duplicate species names
if (anyDuplicated(species_classification$species_name)) {
  duplicates <- unique(
    species_classification$species_name[
      duplicated(species_classification$species_name)
    ]
  )
  
  stop(
    "Duplicate species names in classification CSV: ",
    paste(duplicates, collapse = ", ")
  )
}

# Check permitted category values
if (!all(
  species_classification$category %in% c("butterfly", "moth")
)) {
  stop("Invalid category in species-classification.csv.")
}

# Check permitted UK status values
if (!all(
  species_classification$uk_status %in% c("UK", "non-UK")
)) {
  stop("Invalid uk_status in species-classification.csv.")
}

# Check personal sighting flags
for (column in c("seen_uk", "seen_non_uk")) {
  if (!all(
    species_classification[[column]] %in% c("yes", "no")
  )) {
    stop("Invalid values in classification column: ", column)
  }
}

# ------------------------------------------------------------
# Match catalogue against observed species
# ------------------------------------------------------------

observed_species <- unique(
  unlist(
    lapply(posts, function(post) {
      unlist(
        lapply(post$sites, function(site) {
          vapply(
            site$species,
            function(species) species$name,
            character(1)
          )
        })
      )
    })
  )
)

# Normalise species names for matching
normalise_species_name <- function(x) {
  x <- enc2utf8(x)
  x <- gsub("[\u2018\u2019]", "'", x)
  x <- gsub("[\u2010\u2011\u2012\u2013\u2014]", "-", x)
  x <- trimws(x)
  tolower(x)
}

observed_species_keys <- normalise_species_name(
  observed_species
)

catalogue_species_keys <- normalise_species_name(
  species_classification$species_name
)

# Check for duplicate names after normalisation
if (anyDuplicated(catalogue_species_keys)) {
  stop(
    "Duplicate species names after normalising punctuation/case ",
    "in species-classification.csv."
  )
}

missing_species <- observed_species[
  !observed_species_keys %in% catalogue_species_keys
]

if (length(missing_species) > 0) {
  stop(
    paste0(
      "The following observed species are missing from ",
      "species-classification.csv:\n",
      paste(missing_species, collapse = "\n")
    )
  )
}

# Retain only catalogue entries matching observed species
species_catalogue <- species_classification[
  catalogue_species_keys %in% observed_species_keys,
  required_columns
]

# Convert catalogue numbers to integers
species_catalogue$no <- as.integer(
  species_catalogue$no
)

# Convert catalogue rows into JSON-friendly records
species_catalogue <- lapply(
  seq_len(nrow(species_catalogue)),
  function(i) {
    as.list(species_catalogue[i, , drop = FALSE])
  }
)
# ------------------------------------------------------------
# Assemble complete dataset
# ------------------------------------------------------------

dataset <- list(
  schema_version = 2,
  species_catalogue = species_catalogue,
  posts = posts
)

# ------------------------------------------------------------
# Write JSON file
# ------------------------------------------------------------

output_dir <- file.path(
  repo_dir,
  "assets",
  "data"
)

dir.create(
  output_dir,
  recursive = TRUE,
  showWarnings = FALSE
)

output_file <- file.path(
  output_dir,
  "butterfly-diaries-data.json"
)

jsonlite::write_json(
  dataset,
  path = output_file,
  auto_unbox = TRUE,
  pretty = TRUE,
  null = "null",
  na = "null"
)

invisible(output_file)
