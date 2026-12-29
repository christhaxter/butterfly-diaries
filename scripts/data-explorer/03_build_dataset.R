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
# Assemble complete dataset
# ------------------------------------------------------------

dataset <- list(
  schema_version = 1,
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
