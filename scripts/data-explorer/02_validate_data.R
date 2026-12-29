# ============================================================
# Butterfly Diaries - Data Explorer
# 02: Validate site, species, counts and effort data
# ============================================================

if (!exists("post_data") || !exists("repo_dir")) {
  stop("Please run 01_read_posts.R first.")
}

is_scalar_text <- function(x) {
  is.character(x) &&
    length(x) == 1 &&
    !is.na(x) &&
    nzchar(trimws(x))
}

validation_issues <- character(0)

add_issue <- function(message) {
  validation_issues <<- c(validation_issues, message)
}

# ------------------------------------------------------------
# Validate posts and sites
# ------------------------------------------------------------

for (i in seq_along(post_data)) {
  
  metadata <- post_data[[i]]$metadata
  post_file <- post_data[[i]]$file
  
  if (is.null(metadata)) {
    add_issue(paste(post_file, "- missing metadata"))
    next
  }
  
  if (is.null(metadata$sites)) {
    next
  }
  
  if (!is.list(metadata$sites)) {
    add_issue(paste(post_file, "- sites must be a list"))
    next
  }
  
  for (j in seq_along(metadata$sites)) {
    
    site <- metadata$sites[[j]]
    site_label <- paste0(post_file, " / site ", j)
    
    if (!is.list(site)) {
      add_issue(paste(site_label, "- site entry must be a mapping"))
      next
    }
    
    # Site name
    if (!is_scalar_text(site$name)) {
      add_issue(paste(site_label, "- missing or invalid site name"))
    }
    
    # Species list
    species <- site$species
    
    if (is.null(species)) {
      add_issue(paste(site_label, "- species field is missing"))
      next
    }
    
    # An empty YAML list (species: []) is valid
    if (is.list(species) && length(species) == 0) {
      species <- character(0)
    }
    
    if (!is.character(species)) {
      add_issue(paste(site_label, "- species must be a list of names"))
      next
    }
    
    if (anyNA(species) || any(!nzchar(trimws(species)))) {
      add_issue(paste(site_label, "- species list contains empty names"))
    }
    
    if (anyDuplicated(species)) {
      add_issue(paste(site_label, "- species list contains duplicates"))
    }
    
    # Species counts
    counts <- site$species_counts
    
    if (is.null(counts)) {
      counts <- list()
    }
    
    if (!is.list(counts)) {
      add_issue(paste(site_label, "- species_counts must be a mapping"))
      next
    }
    
    count_names <- names(counts)
    
    if (length(counts) > 0 && is.null(count_names)) {
      add_issue(paste(site_label, "- species_counts must have species names"))
      next
    }
    
    if (length(counts) > 0) {
      
      if (anyNA(count_names) || any(!nzchar(trimws(count_names)))) {
        add_issue(paste(site_label, "- species_counts contains empty names"))
      }
      
      missing_counts <- setdiff(species, count_names)
      extra_counts <- setdiff(count_names, species)
      
      if (length(missing_counts) > 0) {
        add_issue(paste(
          site_label,
          "- species without counts:",
          paste(missing_counts, collapse = ", ")
        ))
      }
      
      if (length(extra_counts) > 0) {
        add_issue(paste(
          site_label,
          "- counts without species:",
          paste(extra_counts, collapse = ", ")
        ))
      }
      
      for (species_name in count_names) {
        
        count_entry <- counts[[species_name]]
        
        if (is.list(count_entry)) {
          
          count_value <- count_entry$count
          
          if (!is.numeric(count_value) ||
              length(count_value) != 1 ||
              is.na(count_value) ||
              !is.finite(count_value) ||
              count_value < 0) {
            add_issue(paste(
              site_label,
              "- invalid count for",
              species_name
            ))
          }
          
          if (!is.null(count_entry$estimated) &&
              !is.logical(count_entry$estimated)) {
            add_issue(paste(
              site_label,
              "- estimated flag must be TRUE or FALSE for",
              species_name
            ))
          }
          
        } else {
          
          if (!is.numeric(count_entry) ||
              length(count_entry) != 1 ||
              is.na(count_entry) ||
              !is.finite(count_entry) ||
              count_entry < 0) {
            add_issue(paste(
              site_label,
              "- invalid count for",
              species_name
            ))
          }
        }
      }
    }
    
    # Coverage
    if (!is.null(site$coverage) &&
        !identical(site$coverage, "partial")) {
      add_issue(paste(
        site_label,
        "- coverage must be 'partial' when specified"
      ))
    }
    
    # Site date
    if (!is.null(site$date)) {
      date_value <- tryCatch(
        as.Date(site$date),
        error = function(e) NA
      )
      
      if (length(date_value) != 1 || is.na(date_value)) {
        add_issue(paste(site_label, "- invalid site date"))
      }
    }
    
    # Site effort
    if (!is.null(site$effort)) {
      
      effort <- site$effort
      
      if (!is.list(effort)) {
        add_issue(paste(site_label, "- effort must be a mapping"))
      } else {
        
        for (field in c("start_time", "end_time")) {
          
          value <- effort[[field]]
          
          if (!is.null(value)) {
            if (length(value) != 1 ||
                !is.character(value) ||
                !grepl("^([01][0-9]|2[0-3]):[0-5][0-9]$", value)) {
              add_issue(paste(
                site_label,
                "- invalid effort",
                field
              ))
            }
          }
        }
        
        if (!is.null(effort$steps)) {
          if (!is.numeric(effort$steps) ||
              length(effort$steps) != 1 ||
              is.na(effort$steps) ||
              !is.finite(effort$steps) ||
              effort$steps < 0) {
            add_issue(paste(site_label, "- invalid effort steps"))
          }
        }
      }
    }
  }
}

# ------------------------------------------------------------
# Stop only if validation issues are found
# ------------------------------------------------------------

if (length(validation_issues) > 0) {
  stop(
    "Data validation found ",
    length(validation_issues),
    " issue(s):\n\n",
    paste(validation_issues, collapse = "\n")
  )
}

invisible(TRUE)
