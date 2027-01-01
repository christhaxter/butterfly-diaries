/* ============================================================
   Butterfly Diaries - Data Explorer
   Data loading, filters, headline statistics and species rankings
   ============================================================ */

document.addEventListener("DOMContentLoaded", function () {

  const explorer = document.getElementById("data-explorer");

  if (!explorer) return;

  const dataUrl = explorer.dataset.sourceUrl;

  // ----------------------------------------------------------
  // Page elements
  // ----------------------------------------------------------

  const startDateInput = document.getElementById("filter-start-date");
  const endDateInput = document.getElementById("filter-end-date");
  const speciesContainer = document.getElementById("filter-species");
  const yearContainer = document.getElementById("filter-year");
  const groupSelect = document.getElementById("filter-group");
  const sourceSelect = document.getElementById("filter-source");
  const resetButton = document.getElementById("reset-filters");

  const filterSummary = document.getElementById("filter-summary");

  const statSpecies = document.getElementById("stat-species");
  const statRecords = document.getElementById("stat-records");
  const statIndividuals = document.getElementById("stat-individuals");
  const statSites = document.getElementById("stat-sites");

  const analysisSelect = document.getElementById("analysis-select");
  const analysisTitle = document.getElementById("analysis-title");
  const analysisDescription = document.getElementById("analysis-description");

  const chartContainer = document.getElementById("explorer-chart");
  const loadingMessage = document.getElementById("explorer-loading");
  const errorMessage = document.getElementById("explorer-error");
  const detailsContainer = document.getElementById("analysis-details");

  const seasonalControls = document.getElementById("seasonal-controls");
  const seasonalMeasureSelect = document.getElementById("seasonal-measure");
  const seasonalResolutionSelect = document.getElementById("seasonal-resolution");
  
  const statSpeciesBreakdown = document.getElementById("stat-species-breakdown");
  
  const categorySelect = document.getElementById("filter-category");
  const geographySelect = document.getElementById("filter-geography");
  const familySelect = document.getElementById("filter-family");
  const subfamilySelect = document.getElementById("filter-subfamily");
  
  // ----------------------------------------------------------
  // Analysis descriptions
  // ----------------------------------------------------------

  const analyses = {
    overview: {
      title: "Overview",
      description:
        "An overview of the species and records included in your current selection."
    },

    annual: {
      title: "Annual patterns",
      description:
        "Explore how the number of records, species and individuals varies between years."
    },

    species: {
      title: "Species rankings",
      description:
        "Compare species by recording frequency, numbers of individuals and the number of sites where they have been recorded."
    },

    phenology: {
      title: "Seasonal trends",
      description:
        "Compare the seasonal recording patterns of selected species across different years, using observation dates."
    },

    sites: {
      title: "Sites and locations",
      description:
        "Explore the distribution of records across the places you have visited."
    }
  };

  // ----------------------------------------------------------
  // Data storage and chart settings
  // ----------------------------------------------------------

  let dataset = null;
  let speciesClassification = new Map();
  
  let rankingMeasure = "records";

  let overviewPopupFamily = null;
  let overviewPopupClose = null;

  const svgNS = "http://www.w3.org/2000/svg";

  // ----------------------------------------------------------
  // Helper functions
  // ----------------------------------------------------------

  function formatNumber(value) {
    return Number(value).toLocaleString("en-GB");
  }

  function getSiteDate(site, post) {
    return site.date || post.date || null;
  }

  function getAllSpecies(posts) {

    const names = new Set();

    posts.forEach(function (post) {
      (post.sites || []).forEach(function (site) {
        (site.species || []).forEach(function (species) {
          if (species && species.name) {
            names.add(species.name);
          }
        });
      });
    });

    return Array.from(names).sort(function (a, b) {
      return a.localeCompare(b, "en-GB");
    });
  }

  // Prioritise UK species //
  
  function normaliseSpeciesName(name) {
    return String(name)
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u2010\u2011\u2012\u2013\u2014]/g, "-")
      .trim()
      .toLocaleLowerCase("en-GB");
  }

  function getSpeciesGroup(speciesName) {

    const classification = speciesClassification.get(
      normaliseSpeciesName(speciesName)
    );

    if (!classification) {
      return "other";
    }

    if (classification.category === "moth") {
      return "moths";
    }

    if (
      classification.category === "butterfly" &&
      classification.seen_uk === "yes"
    ) {
      return "uk";
    }

    if (
      classification.category === "butterfly" &&
      classification.seen_uk === "no" &&
      classification.seen_non_uk === "yes"
    ) {
      return "non-uk";
    }

    return "other";
  }
  
  function createSvgElement(name, attributes, textContent) {

    const element = document.createElementNS(svgNS, name);

    Object.entries(attributes || {}).forEach(function ([key, value]) {
      element.setAttribute(key, value);
    });

    if (textContent !== undefined) {
      element.textContent = textContent;
    }

    return element;
  }

  // ----------------------------------------------------------
  // Family classifications
  // ----------------------------------------------------------

  function populateClassificationFilters() {
    familySelect.value = "all";
    subfamilySelect.value = "all";
  }
  
  // ----------------------------------------------------------
  // Populate filter controls
  // ----------------------------------------------------------

  function populateFilters() {
  
    // Populate the shared Species checkbox list.
    const speciesNames = getAllSpecies(dataset.posts);
    
    speciesNames.forEach(function (name, index) {
      const wrapper = document.createElement("label");
      wrapper.className = "species-checkbox-option";
    
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.name = "filter-species";
      checkbox.value = name;
      checkbox.id = "filter-species-" + index;
    
      const text = document.createElement("span");
      text.textContent = name;
    
      wrapper.appendChild(checkbox);
      wrapper.appendChild(text);
      speciesContainer.appendChild(wrapper);
    });
  
    updateSpeciesDropdownLabel();
  
    // Populate the shared Year checkbox list.
    const years = new Set();
    
    dataset.posts.forEach(function (post) {
      (post.sites || []).forEach(function (site) {
    
        const date = getSiteDate(site, post);
    
        if (date && date.length >= 4) {
          years.add(date.substring(0, 4));
        }
    
      });
    });
    
    Array.from(years)
      .sort()
      .forEach(function (year, index) {
    
        const wrapper = document.createElement("label");
        wrapper.className = "species-checkbox-option";
    
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "filter-year";
        checkbox.value = year;
        checkbox.id = "filter-year-" + index;
    
        const text = document.createElement("span");
        text.textContent = year;
    
        wrapper.appendChild(checkbox);
        wrapper.appendChild(text);
        yearContainer.appendChild(wrapper);
    
      });
    
    updateYearDropdownLabel();
  
    // Species-group classification will be added separately.
    groupSelect.disabled = true;
    groupSelect.title =
      "Species-group classification will be added in a later stage.";
  
    const groupOption = document.createElement("option");
    groupOption.value = "";
    groupOption.textContent = "Classification coming soon";
    groupSelect.appendChild(groupOption);
  }

  // ----------------------------------------------------------
  // Apply shared filters
  // ----------------------------------------------------------
  
  function getFilteredSites(excludeDimension) {
  
    const startDate = startDateInput.value;
    const endDate = endDateInput.value;
  
    const selectedSpecies = excludeDimension === "species"
      ? []
      : Array.from(
          speciesContainer.querySelectorAll("input[type='checkbox']:checked")
        ).map(checkbox => checkbox.value);
  
    const selectedYears = excludeDimension === "years"
      ? []
      : Array.from(
          yearContainer.querySelectorAll("input[type='checkbox']:checked")
        ).map(checkbox => checkbox.value);
  
    const selectedSource = sourceSelect.value;
  
    const selectedCategory = excludeDimension === "category"
      ? "all"
      : categorySelect.value;
  
    const selectedGeography = excludeDimension === "geography"
      ? "all"
      : geographySelect.value;
  
    const selectedFamily = excludeDimension === "family"
      ? "all"
      : familySelect.value;
  
    const selectedSubfamily = excludeDimension === "subfamily"
      ? "all"
      : subfamilySelect.value;
  
    const filteredSites = [];
  
    dataset.posts.forEach(function (post) {
  
      // All current records come from the diary.
      if (selectedSource && selectedSource !== "diary") return;
  
      (post.sites || []).forEach(function (site) {
  
        const siteDate = getSiteDate(site, post);
  
        // Date range.
        // The dates dimension can be excluded when calculating
        // which dates are available under the other filters.
        if (excludeDimension !== "dates") {
          if (startDate && (!siteDate || siteDate < startDate)) return;
          if (endDate && (!siteDate || siteDate > endDate)) return;
        }
  
        // Year selection.
        if (selectedYears.length > 0) {
  
          if (!siteDate || siteDate.length < 4) return;
  
          const year = siteDate.substring(0, 4);
  
          if (!selectedYears.includes(year)) return;
        }
  
        // Species selection.
        let species = site.species || [];
  
        if (selectedSpecies.length > 0) {
          species = species.filter(function (item) {
            return selectedSpecies.includes(item.name);
          });
        }
  
        // Classification and personal sightings filters.
        species = species.filter(function (item) {
  
          const classification = speciesClassification.get(
            normaliseSpeciesName(item.name)
          );
  
          // Keep all species when no classification filter is selected.
          if (
            selectedCategory === "all" &&
            selectedGeography === "all" &&
            selectedFamily === "all" &&
            selectedSubfamily === "all"
          ) {
            return true;
          }
  
          // A classification entry is required for the new filters.
          if (!classification) return false;
  
          // Species category.
          if (selectedCategory === "uk") {
            if (
              classification.category !== "butterfly" ||
              classification.uk_status !== "UK"
            ) return false;
          }
  
          if (selectedCategory === "non-uk") {
            if (
              classification.category !== "butterfly" ||
              classification.uk_status !== "non-UK"
            ) return false;
          }
  
          if (selectedCategory === "moths") {
            if (classification.category !== "moth") return false;
          }
  
          // Personal sightings.
          if (
            selectedGeography === "uk" &&
            classification.seen_uk !== "yes"
          ) return false;
  
          if (
            selectedGeography === "overseas" &&
            classification.seen_non_uk !== "yes"
          ) return false;
  
          // Family.
          if (
            selectedFamily !== "all" &&
            classification.family !== selectedFamily
          ) return false;
  
          // Sub-family.
          if (
            selectedSubfamily !== "all" &&
            classification.sub_family !== selectedSubfamily
          ) return false;
  
          return true;
        });
  
        // Exclude sites with no species remaining after filtering.
        if (species.length === 0) return;
  
        filteredSites.push({
          post: post,
          site: site,
          date: siteDate,
          species: species
        });
  
      });
  
    });
  
    return filteredSites;
  }
  
  
  // ----------------------------------------------------------
  // Calculate available filter values
  // ----------------------------------------------------------
  
  function getAvailableFilterValues(dimension) {
  
    const candidateSites = getFilteredSites(dimension);
    const available = new Set();
  
    candidateSites.forEach(function (entry) {
  
      // Species.
      if (dimension === "species") {
  
        entry.species.forEach(function (species) {
          if (species.name) {
            available.add(species.name);
          }
        });
  
        return;
      }
  
      // Years.
      if (dimension === "years") {
  
        if (entry.date && entry.date.length >= 4) {
          available.add(entry.date.substring(0, 4));
        }
  
        return;
      }
  
      // Date boundaries.
      if (dimension === "dates") {
  
        if (entry.date && entry.date.length >= 10) {
          available.add(entry.date);
        }
  
        return;
      }
  
      // Classification-based availability.
      entry.species.forEach(function (species) {
  
        const classification = speciesClassification.get(
          normaliseSpeciesName(species.name)
        );
  
        if (!classification) return;
  
        if (dimension === "category") {
  
          if (
            classification.category === "butterfly" &&
            classification.uk_status === "UK"
          ) {
            available.add("uk");
          }
  
          if (
            classification.category === "butterfly" &&
            classification.uk_status === "non-UK"
          ) {
            available.add("non-uk");
          }
  
          if (classification.category === "moth") {
            available.add("moths");
          }
  
        }
  
        if (dimension === "geography") {
  
          if (classification.seen_uk === "yes") {
            available.add("uk");
          }
  
          if (classification.seen_non_uk === "yes") {
            available.add("overseas");
          }
  
        }
  
        if (dimension === "family" && classification.family) {
          available.add(classification.family);
        }
  
        if (
          dimension === "subfamily" &&
          classification.sub_family
        ) {
          available.add(classification.sub_family);
        }
  
      });
  
    });
  
    return available;
  }
  
  
  // ----------------------------------------------------------
  // Update checkbox availability
  // ----------------------------------------------------------
  
  function updateCheckboxAvailability(container, availableValues) {

    const isSpeciesFilter = container.id === "filter-species";
  
    container.querySelectorAll("input[type='checkbox']").forEach(
      function (checkbox) {
  
        const unavailable =
          !availableValues.has(checkbox.value) &&
          !checkbox.checked;
  
        const wrapper = checkbox.closest(".species-checkbox-option");
  
        if (isSpeciesFilter) {
  
          // Hide unavailable species and prevent selection.
          if (wrapper) {
            wrapper.style.display = unavailable ? "none" : "";
          }
  
          checkbox.disabled = unavailable;
  
        } else {
  
          // Keep unavailable years visible but disabled.
          checkbox.disabled = unavailable;
  
          if (wrapper) {
            wrapper.classList.toggle(
              "filter-option-unavailable",
              unavailable
            );
          }
  
        }
  
      }
    );
  
  }
  
  
  // ----------------------------------------------------------
  // Update fixed classification dropdown availability
  // ----------------------------------------------------------
  
  function updateFixedSelectAvailability(select, availableValues) {
  
    Array.from(select.options).forEach(function (option) {
  
      if (option.value === "all") {
        option.disabled = false;
        return;
      }
  
      // Do not disable the current selection. This matters when
      // the date range is incompatible with the selected filter:
      // the date values must not be silently changed.
      option.disabled =
        !availableValues.has(option.value) &&
        option.value !== select.value;
  
    });
  
  }
  
  
  // ----------------------------------------------------------
  // Rebuild Family and Sub-family dropdowns
  // ----------------------------------------------------------
  
  function rebuildClassificationSelect(select, availableValues, allLabel) {
  
    const selectedValue = select.value;
  
    const values = Array.from(availableValues).sort(function (a, b) {
      return a.localeCompare(b, "en-GB");
    });
  
    // Preserve a current selection even if it temporarily has no
    // matching records because of the date-range exception.
    if (
      selectedValue !== "all" &&
      !availableValues.has(selectedValue)
    ) {
      values.push(selectedValue);
    }
  
    select.replaceChildren();
  
    const allOption = document.createElement("option");
    allOption.value = "all";
    allOption.textContent = allLabel;
    select.appendChild(allOption);
  
    values.forEach(function (value) {
  
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
  
      select.appendChild(option);
  
    });
  
    select.value = selectedValue || "all";
  
  }
  
  
  // ----------------------------------------------------------
  // Synchronise all available filter options
  // ----------------------------------------------------------
  
  function updateFilterAvailability() {
  
    const availableSpecies = getAvailableFilterValues("species");
    const availableYears = getAvailableFilterValues("years");
  
    const availableCategories = getAvailableFilterValues("category");
    const availableGeography = getAvailableFilterValues("geography");
  
    const availableFamilies = getAvailableFilterValues("family");
    const availableSubfamilies = getAvailableFilterValues("subfamily");
  
    const availableDates = Array.from(
      getAvailableFilterValues("dates")
    ).sort();
  
    // Species and Year checkboxes.
    updateCheckboxAvailability(speciesContainer, availableSpecies);
    updateCheckboxAvailability(yearContainer, availableYears);
  
    // Fixed classification options.
    updateFixedSelectAvailability(
      categorySelect,
      availableCategories
    );
  
    updateFixedSelectAvailability(
      geographySelect,
      availableGeography
    );
  
    // Dynamic classification options.
    rebuildClassificationSelect(
      familySelect,
      availableFamilies,
      "All families"
    );
  
    rebuildClassificationSelect(
      subfamilySelect,
      availableSubfamilies,
      "All sub-families"
    );
  
    // Date boundaries respond to the other filters.
    // The actual From and To values are deliberately untouched.
    if (availableDates.length > 0) {
  
      startDateInput.min = availableDates[0];
      startDateInput.max = availableDates[availableDates.length - 1];
  
      endDateInput.min = availableDates[0];
      endDateInput.max = availableDates[availableDates.length - 1];
  
    } else {
  
      startDateInput.removeAttribute("min");
      startDateInput.removeAttribute("max");
  
      endDateInput.removeAttribute("min");
      endDateInput.removeAttribute("max");
  
    }
  
  }
  
  
  // ----------------------------------------------------------
  // Reconcile selections after a filter changes
  // ----------------------------------------------------------
  
  function reconcileFilters(anchor) {
  
    const dimensions = [
      "species",
      "years",
      "category",
      "geography",
      "family",
      "subfamily"
    ];
  
    // The most recently changed dimension is the anchor.
    // Its selections are retained while incompatible selections
    // in the other dimensions are removed.
    dimensions.forEach(function (dimension) {
  
      if (dimension === anchor) return;
  
      const available = getAvailableFilterValues(dimension);
  
      if (dimension === "species") {
  
        speciesContainer.querySelectorAll(
          "input[type='checkbox']:checked"
        ).forEach(function (checkbox) {
  
          if (!available.has(checkbox.value)) {
            checkbox.checked = false;
          }
  
        });
  
      }
  
      if (dimension === "years") {
  
        yearContainer.querySelectorAll(
          "input[type='checkbox']:checked"
        ).forEach(function (checkbox) {
  
          if (!available.has(checkbox.value)) {
            checkbox.checked = false;
          }
  
        });
  
      }
  
      if (
        dimension === "category" &&
        categorySelect.value !== "all" &&
        !available.has(categorySelect.value)
      ) {
        categorySelect.value = "all";
      }
  
      if (
        dimension === "geography" &&
        geographySelect.value !== "all" &&
        !available.has(geographySelect.value)
      ) {
        geographySelect.value = "all";
      }
  
      if (
        dimension === "family" &&
        familySelect.value !== "all" &&
        !available.has(familySelect.value)
      ) {
        familySelect.value = "all";
      }
  
      if (
        dimension === "subfamily" &&
        subfamilySelect.value !== "all" &&
        !available.has(subfamilySelect.value)
      ) {
        subfamilySelect.value = "all";
      }
  
    });
  
    // Update option availability after all incompatible selections
    // have been removed.
    updateFilterAvailability();
  
    updateSpeciesDropdownLabel();
    updateYearDropdownLabel();
  
  }

  // ----------------------------------------------------------
  // Calculate headline statistics
  // ----------------------------------------------------------

  function calculateStatistics(filteredSites) {

    const speciesNames = new Set();
    const siteNames = new Set();

    let speciesRecords = 0;
    let individuals = 0;

    filteredSites.forEach(function (entry) {

      siteNames.add(entry.site.name);

      entry.species.forEach(function (species) {

        speciesNames.add(species.name);
        speciesRecords++;

        if (
          typeof species.count === "number" &&
          Number.isFinite(species.count)
        ) {
          individuals += species.count;
        }

      });

    });

    const speciesBreakdown = {
      uk: 0,
      nonUk: 0,
      moths: 0,
      other: 0
    };

    speciesNames.forEach(function (name) {

      const group = getSpeciesGroup(name);

      if (group === "uk") {
        speciesBreakdown.uk++;
      } else if (group === "non-uk") {
        speciesBreakdown.nonUk++;
      } else if (group === "moths") {
        speciesBreakdown.moths++;
      } else {
        speciesBreakdown.other++;
      }

    });

    return {
      species: speciesNames.size,
      records: speciesRecords,
      individuals: individuals,
      sites: siteNames.size,
      speciesBreakdown: speciesBreakdown
    };
  }

  // ----------------------------------------------------------
  // Update headline statistics
  // ----------------------------------------------------------

  function updateStatistics(filteredSites) {

    const stats = calculateStatistics(filteredSites);
    const breakdown = stats.speciesBreakdown;

    statSpecies.textContent =
      formatNumber(stats.species) +
      " (" +
      formatNumber(breakdown.uk) +
      "*)";

    statRecords.textContent = formatNumber(stats.records);
    statIndividuals.textContent = formatNumber(stats.individuals);
    statSites.textContent = formatNumber(stats.sites);

    statSpeciesBreakdown.replaceChildren();

    [
      {
        label: "UK butterflies",
        value: breakdown.uk
      },
      {
        label: "Non-UK butterflies",
        value: breakdown.nonUk
      },
      {
        label: "Moths",
        value: breakdown.moths
      }
    ].forEach(function (item) {

      const listItem = document.createElement("li");

      listItem.textContent =
        item.label + ": " + formatNumber(item.value);

      statSpeciesBreakdown.appendChild(listItem);

    });

  }
  
  // ----------------------------------------------------------
  // Update filter summary
  // ----------------------------------------------------------

  function updateFilterSummary(filteredSites) {

    const postCount = new Set(
      filteredSites.map(function (entry) {
        return entry.post.file;
      })
    ).size;

    filterSummary.textContent =
      formatNumber(filteredSites.length) +
      " site entries across " +
      formatNumber(postCount) +
      " diary posts match the current filters.";

  }

  // ----------------------------------------------------------
  // Aggregate species ranking data
  // ----------------------------------------------------------

  function calculateSpeciesRankings(filteredSites) {

    const rankings = new Map();

    filteredSites.forEach(function (entry) {

      const siteName = entry.site.name;

      entry.species.forEach(function (species) {

        if (!species.name) return;

        if (!rankings.has(species.name)) {
          rankings.set(species.name, {
            name: species.name,
            records: 0,
            sites: new Set(),
            exactIndividuals: 0,
            estimatedIndividuals: 0,
            countedRecords: 0
          });
        }

        const item = rankings.get(species.name);

        // One occurrence per site entry.
        item.records++;

        // Distinct named sites, rather than individual visits.
        item.sites.add(siteName);

        if (
          typeof species.count === "number" &&
          Number.isFinite(species.count)
        ) {

          item.countedRecords++;

          if (species.estimated === true) {
            item.estimatedIndividuals += species.count;
          } else {
            item.exactIndividuals += species.count;
          }

        }

      });

    });

    return Array.from(rankings.values()).map(function (item) {

      return {
        name: item.name,
        records: item.records,
        sites: item.sites.size,
        exactIndividuals: item.exactIndividuals,
        estimatedIndividuals: item.estimatedIndividuals,
        individuals:
          item.exactIndividuals + item.estimatedIndividuals,
        countedRecords: item.countedRecords
      };

    });

  }

  // ----------------------------------------------------------
  // Draw species ranking chart
  // ----------------------------------------------------------

  function drawSpeciesRanking(filteredSites) {

    chartContainer.replaceChildren();
    detailsContainer.replaceChildren();
  
    const rankings = calculateSpeciesRankings(filteredSites);
  
    const measures = {
      records: {
        label: "Site-species records",
        axis: "Number of site-species records",
        value: item => item.records
      },
      individuals: {
        label: "Individuals counted",
        axis: "Number of individuals",
        value: item => item.individuals
      },
      sites: {
        label: "Number of sites",
        axis: "Number of distinct sites",
        value: item => item.sites
      }
    };
  
    const measure = measures[rankingMeasure];
  
    // Measure selector
    const controls = document.createElement("div");
    controls.className = "ranking-controls";
    controls.style.marginBottom = "1.5rem";
  
    const label = document.createElement("label");
    label.htmlFor = "ranking-measure";
    label.textContent = "Rank species by ";
    label.style.fontWeight = "600";
  
    const select = document.createElement("select");
    select.id = "ranking-measure";
    select.style.marginLeft = "0.4rem";
    select.style.padding = "0.45rem 0.6rem";
    select.style.maxWidth = "100%";
  
    Object.entries(measures).forEach(function ([value, option]) {
      const choice = document.createElement("option");
      choice.value = value;
      choice.textContent = option.label;
      choice.selected = value === rankingMeasure;
      select.appendChild(choice);
    });
  
    select.addEventListener("change", function () {
      rankingMeasure = select.value;
      drawSpeciesRanking(filteredSites);
    });
  
    label.appendChild(select);
    controls.appendChild(label);
    chartContainer.appendChild(controls);
  
    // Sort species
    const sorted = rankings
      .filter(item => measure.value(item) > 0)
      .sort(function (a, b) {
        const difference = measure.value(b) - measure.value(a);
        return difference !== 0
          ? difference
          : a.name.localeCompare(b.name, "en-GB");
      });
  
    if (sorted.length === 0) {
      const message = document.createElement("p");
      message.className = "explorer-message";
      message.textContent =
        "There are no records available for this ranking with the current filters.";
      chartContainer.appendChild(message);
      return;
    }
  
    // --------------------------------------------------------
    // Responsive dimensions
    // --------------------------------------------------------
  
    const availableWidth = chartContainer.clientWidth || 900;
  
    // Preserve original desktop dimensions.
    // Adapt chart dimensions on smaller screens.
    const mobile = availableWidth < 700;
  
    const chartWidth = mobile
      ? availableWidth
      : 900;
  
    const leftMargin = mobile
      ? Math.min(availableWidth * 0.40, 190)
      : 245;
  
    const rightMargin = mobile ? 38 : 85;
  
    const topMargin = 25;
    const bottomMargin = 55;
    const rowHeight = mobile ? 32 : 34;
  
    const chartHeight =
      topMargin + sorted.length * rowHeight + bottomMargin;
  
    const plotWidth = chartWidth - leftMargin - rightMargin;
  
    const maximum = Math.max(
      ...sorted.map(item => measure.value(item))
    );
  
    const axisMaximum = Math.ceil(maximum * 1.08) || 1;
  
    // --------------------------------------------------------
    // SVG chart
    // --------------------------------------------------------
  
    const svg = createSvgElement("svg", {
      viewBox: `0 0 ${chartWidth} ${chartHeight}`,
      width: "100%",
      role: "img",
      "aria-label": "Species ranked by " + measure.label.toLowerCase()
    });
  
    svg.style.display = "block";
    svg.style.width = "100%";
    svg.style.height = "auto";
  
    // Grid lines and axis labels.
    const tickCount = 4;
  
    for (let i = 0; i <= tickCount; i++) {
  
      const value = axisMaximum * i / tickCount;
      const x = leftMargin + plotWidth * i / tickCount;
  
      svg.appendChild(createSvgElement("line", {
        x1: x,
        y1: topMargin - 8,
        x2: x,
        y2: chartHeight - bottomMargin + 5,
        stroke: "#deded8",
        "stroke-width": 1
      }));
  
      svg.appendChild(createSvgElement("text", {
        x: x,
        y: chartHeight - bottomMargin + 25,
        fill: "#666b65",
        "font-size": mobile ? 10 : 12,
        "text-anchor": "middle"
      }, formatNumber(Math.round(value))));
  
    }
  
    // Species rows.
    sorted.forEach(function (item, index) {
  
      const y = topMargin + index * rowHeight;
      const value = measure.value(item);
      const barWidth = (value / axisMaximum) * plotWidth;
  
      // Species name remains alongside the bar.
      svg.appendChild(createSvgElement("text", {
        x: leftMargin - 9,
        y: y + (mobile ? 18 : 19),
        fill: "#343b35",
        "font-size": mobile ? 10 : 13,
        "text-anchor": "end"
      }, item.name));
  
      // Bars.
      if (rankingMeasure === "individuals") {
  
        const exactWidth =
          (item.exactIndividuals / axisMaximum) * plotWidth;
  
        const estimatedWidth =
          (item.estimatedIndividuals / axisMaximum) * plotWidth;
  
        if (exactWidth > 0) {
          svg.appendChild(createSvgElement("rect", {
            x: leftMargin,
            y: y + 6,
            width: exactWidth,
            height: mobile ? 15 : 17,
            rx: 2,
            fill: "#718b78"
          }));
        }
  
        if (estimatedWidth > 0) {
          svg.appendChild(createSvgElement("rect", {
            x: leftMargin + exactWidth,
            y: y + 6,
            width: estimatedWidth,
            height: mobile ? 15 : 17,
            rx: 2,
            fill: "#b7a477"
          }));
        }
  
      } else {
  
        svg.appendChild(createSvgElement("rect", {
          x: leftMargin,
          y: y + 6,
          width: barWidth,
          height: mobile ? 15 : 17,
          rx: 2,
          fill: "#718b78"
        }));
  
      }
  
      // Tooltip.
      const tooltip = rankingMeasure === "individuals"
        ? item.name + ": " + formatNumber(value) +
          " individuals (" +
          formatNumber(item.exactIndividuals) + " exact, " +
          formatNumber(item.estimatedIndividuals) + " estimated)"
        : item.name + ": " + formatNumber(value) +
          " " + measure.label.toLowerCase();
  
      svg.appendChild(createSvgElement("title", {}, tooltip));
  
      // Value at the end of the bar.
      svg.appendChild(createSvgElement("text", {
        x: leftMargin + barWidth + 5,
        y: y + (mobile ? 18 : 19),
        fill: "#343b35",
        "font-size": mobile ? 10 : 12,
        "font-weight": 600
      }, formatNumber(value)));
  
    });
  
    // Axis title.
    svg.appendChild(createSvgElement("text", {
      x: leftMargin + plotWidth / 2,
      y: chartHeight - 8,
      fill: "#555b55",
      "font-size": mobile ? 10 : 12,
      "text-anchor": "middle"
    }, measure.axis));
  
    // No horizontal scrolling container or minimum SVG width.
    chartContainer.appendChild(svg);
  
    // --------------------------------------------------------
    // Supporting information
    // --------------------------------------------------------
  
    const note = document.createElement("p");
    note.style.marginTop = "1rem";
    note.style.fontSize = "0.9rem";
    note.style.color = "#626a62";
  
    if (rankingMeasure === "records") {
      note.textContent =
        "Ranked by the number of site entries in which each species was recorded. " +
        "Repeated visits to the same site contribute separate records.";
    } else if (rankingMeasure === "sites") {
      note.textContent =
        "Ranked by the number of distinct named sites at which each species was recorded. " +
        "Repeated visits to the same site count once.";
    } else {
      note.textContent =
        "Totals include both exact and estimated counts where available. " +
        "Species without a recorded count are excluded from this ranking.";
    }
  
    detailsContainer.appendChild(note);
  
    if (rankingMeasure === "individuals") {
  
      const legend = document.createElement("div");
      legend.style.display = "flex";
      legend.style.flexWrap = "wrap";
      legend.style.gap = "1.2rem";
      legend.style.marginTop = "0.75rem";
      legend.style.fontSize = "0.85rem";
  
      [
        { colour: "#718b78", label: "Exact counts" },
        { colour: "#b7a477", label: "Estimated counts" }
      ].forEach(function (entry) {
  
        const item = document.createElement("span");
        item.style.display = "inline-flex";
        item.style.alignItems = "center";
        item.style.gap = "0.4rem";
  
        const swatch = document.createElement("span");
        swatch.style.display = "inline-block";
        swatch.style.width = "13px";
        swatch.style.height = "13px";
        swatch.style.borderRadius = "2px";
        swatch.style.background = entry.colour;
  
        item.appendChild(swatch);
        item.appendChild(document.createTextNode(entry.label));
        legend.appendChild(item);
  
      });
  
      detailsContainer.appendChild(legend);
  
      const countedRecords = sorted.reduce(
        (sum, item) => sum + item.countedRecords,
        0
      );
  
      const coverage = document.createElement("p");
      coverage.style.marginTop = "0.75rem";
      coverage.style.fontSize = "0.85rem";
      coverage.style.color = "#626a62";
  
      coverage.textContent =
        formatNumber(countedRecords) +
        " species records have a numerical count in the current selection.";
  
      detailsContainer.appendChild(coverage);
  
    }
  
  }

  // ----------------------------------------------------------
  // Seasonal trends line chart
  // ----------------------------------------------------------

  function drawSeasonalTrends(filteredSites) {
  
    chartContainer.replaceChildren();
    detailsContainer.replaceChildren();
  
    const measure = seasonalMeasureSelect.value;
    const resolution = seasonalResolutionSelect.value;
  
    const selectedSpecies = Array.from(
      speciesContainer.querySelectorAll("input[type='checkbox']:checked")
    ).map(checkbox => checkbox.value);
    
    const hasClassificationFilter =
      categorySelect.value !== "all" ||
      geographySelect.value !== "all" ||
      familySelect.value !== "all" ||
      subfamilySelect.value !== "all";
    
    const speciesToPlot = selectedSpecies.length > 0
      ? selectedSpecies
      : hasClassificationFilter
        ? Array.from(new Set(
            filteredSites.flatMap(entry =>
              entry.species.map(species => species.name)
            )
          ))
        : [];
    
    if (speciesToPlot.length === 0) {
      showSeasonalMessage(
        "Select one or more species, or apply a species classification filter, to display seasonal trends."
      );
      return;
    }
  
    // --------------------------------------------------------
    // Aggregate observations by actual observation date.
    // --------------------------------------------------------
  
    const totals = new Map();
  
    let estimatedCountPresent = false;
    let numericalCountRecords = 0;
  
    const availableSpecies = new Set();
  
    filteredSites.forEach(function (entry) {
  
      const date = entry.date;
  
      if (!date || date.length < 10) return;
  
      const year = date.substring(0, 4);
      const month = Number(date.substring(5, 7));
      const day = Number(date.substring(8, 10));
  
      if (
        !Number.isInteger(month) ||
        !Number.isInteger(day) ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > new Date(Date.UTC(2024, month, 0)).getUTCDate()
      ) return;
  
      const seasonalDate = date.substring(5, 10);
  
      entry.species.forEach(function (species) {
  
        if (!speciesToPlot.includes(species.name)) return;
  
        availableSpecies.add(species.name);
  
        const key = [
          species.name,
          year,
          seasonalDate
        ].join("|");
  
        if (!totals.has(key)) {
          totals.set(key, {
            species: species.name,
            year: year,
            month: month,
            day: day,
            records: 0,
            individuals: 0,
            sites: new Set()
          });
        }
  
        const item = totals.get(key);
  
        item.records++;
        item.sites.add(entry.site.name);
  
        if (
          typeof species.count === "number" &&
          Number.isFinite(species.count)
        ) {
  
          numericalCountRecords++;
          item.individuals += species.count;
  
          if (species.estimated === true) {
            estimatedCountPresent = true;
          }
  
        }
  
      });
  
    });
  
    const plottedSpecies = speciesToPlot.filter(function (species) {
      return availableSpecies.has(species);
    });
  
    const observations = Array.from(totals.values());
  
    if (observations.length === 0) {
      showSeasonalMessage(
        "There are no dated observations for the selected species and filters."
      );
      return;
    }
  
    const selectedYears = Array.from(
      new Set(observations.map(item => item.year))
    ).sort();
  
    // --------------------------------------------------------
    // Seasonal calendar and date-axis boundaries.
    //
    // A leap-year reference calendar accommodates 29 February.
    // Dates are aligned by month/day to compare different years.
    // --------------------------------------------------------
  
    const referenceYear = 2024;
    const daysInYear = 366;
  
    observations.forEach(function (item) {
  
      item.dayOfYear =
        (Date.UTC(referenceYear, item.month - 1, item.day) -
         Date.UTC(referenceYear, 0, 1)) / 86400000;
  
    });
  
    const minimumObservedDay = Math.min(
      ...observations.map(item => item.dayOfYear)
    );
  
    const maximumObservedDay = Math.max(
      ...observations.map(item => item.dayOfYear)
    );
  
    function dateToSeasonalDay(dateString) {
  
      if (!dateString || dateString.length < 10) return null;
  
      const month = Number(dateString.substring(5, 7));
      const day = Number(dateString.substring(8, 10));
  
      if (
        !Number.isInteger(month) ||
        !Number.isInteger(day) ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > new Date(Date.UTC(referenceYear, month, 0)).getUTCDate()
      ) return null;
  
      return (
        Date.UTC(referenceYear, month - 1, day) -
        Date.UTC(referenceYear, 0, 1)
      ) / 86400000;
  
    }
  
    const requestedStart = dateToSeasonalDay(
      startDateInput.value
    );

    const requestedEnd = dateToSeasonalDay(
      endDateInput.value
    );

    // Default to the complete calendar year.
    // Each blank boundary independently defaults to
    // the beginning or end of the calendar year.
    let axisStart = requestedStart !== null
      ? requestedStart
      : 0;

    let axisEnd = requestedEnd !== null
      ? requestedEnd
      : daysInYear - 1;

    // Handle a date range crossing December/January.
    if (axisEnd < axisStart) {
      axisEnd += daysInYear;
    }

    if (axisEnd < axisStart) {
      showSeasonalMessage(
        "The selected date range could not be displayed."
      );
      return;
    }
  
    function unwrapDay(day) {
      return day < axisStart ? day + daysInYear : day;
    }
  
    const unwrappedStart = axisStart;
    const unwrappedEnd = axisEnd;
  
    const xDayRange = Math.max(
      1,
      unwrappedEnd - unwrappedStart
    );
  
    // --------------------------------------------------------
    // Measures
    // --------------------------------------------------------
  
    const measureDetails = {
      records: {
        label: "Site-species records",
        axis: "Number of site-species records",
        value: item => item.records
      },
      individuals: {
        label: "Individuals counted",
        axis: "Number of individuals counted",
        value: item => item.individuals
      },
      sites: {
        label: "Distinct sites",
        axis: "Number of distinct sites",
        value: item => item.sites.size
      }
    };
  
    const selectedMeasure = measureDetails[measure];
  
    // --------------------------------------------------------
    // Chart dimensions
    // --------------------------------------------------------
  
    const availableWidth = chartContainer.clientWidth || 900;
    const mobile = availableWidth < 700;
  
    const chartWidth = mobile ? availableWidth : 900;
    const chartHeight = mobile ? 340 : 440;
  
    const leftMargin = mobile ? 52 : 75;
    const rightMargin = 25;
    const topMargin = 35;
    const bottomMargin = 65;
  
    const plotWidth = chartWidth - leftMargin - rightMargin;
    const plotHeight = chartHeight - topMargin - bottomMargin;
  
    const xPosition = function (day) {
      return leftMargin +
        ((day - unwrappedStart) / xDayRange) * plotWidth;
    };
  
    // --------------------------------------------------------
    // Build each species/year series at the selected resolution.
    // --------------------------------------------------------
  
    const plottedSeries = [];
  
    plottedSpecies.forEach(function (species) {
  
      selectedYears.forEach(function (year) {
  
        const actualSeries = observations
          .filter(function (item) {
            return item.species === species && item.year === year;
          })
          .map(function (item) {
            return {
              ...item,
              plotDay: unwrapDay(item.dayOfYear)
            };
          })
          .filter(function (item) {
            return item.plotDay >= unwrappedStart &&
              item.plotDay <= unwrappedEnd;
          })
          .sort(function (a, b) {
            return a.plotDay - b.plotDay;
          });
  
        if (actualSeries.length === 0) return;
  
        const dailyValues = new Map();
  
        actualSeries.forEach(function (item) {
          dailyValues.set(item.plotDay, item);
        });
  
        const points = [];
  
        // ----------------------------------------------------
        // DAILY
        // One point per calendar day, including zeroes.
        // ----------------------------------------------------
  
        if (resolution === "daily") {
          for (let day = unwrappedStart; day <= unwrappedEnd; day++) {
            const item = dailyValues.get(day);
        
            const calendarDate = new Date(
              Date.UTC(2024, 0, 1) + day * 86400000
            );
        
            points.push({
              plotDay: day,
              value: item ? selectedMeasure.value(item) : 0,
              label: calendarDate.toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short"
              }),
              actual: Boolean(item)
            });
          }
        }
  
        // ----------------------------------------------------
        // WEEKLY
        // Seven-day periods, Monday to Sunday.
        // Weeks are aligned consistently across years.
        // ----------------------------------------------------
  
        else if (resolution === "weekly") {
  
          const weeklyTotals = new Map();
  
          actualSeries.forEach(function (item) {
  
            const weekStart = Math.floor(item.plotDay / 7) * 7;
  
            if (!weeklyTotals.has(weekStart)) {
              weeklyTotals.set(weekStart, {
                records: 0,
                individuals: 0,
                sites: new Set()
              });
            }
  
            const bucket = weeklyTotals.get(weekStart);
  
            bucket.records += item.records;
            bucket.individuals += item.individuals;
  
            item.sites.forEach(function (site) {
              bucket.sites.add(site);
            });
  
          });
  
          const firstWeek =
            Math.floor(unwrappedStart / 7) * 7;
  
          for (
            let weekStart = firstWeek;
            weekStart <= unwrappedEnd;
            weekStart += 7
          ) {
  
            const bucket = weeklyTotals.get(weekStart) || {
              records: 0,
              individuals: 0,
              sites: new Set()
            };
  
            const periodStart = Math.max(
              weekStart,
              unwrappedStart
            );
  
            const periodEnd = Math.min(
              weekStart + 6,
              unwrappedEnd
            );
  
            points.push({
              plotDay: (periodStart + periodEnd) / 2,
              value: selectedMeasure.value(bucket),
              label: "Week beginning " +
                new Date(
                  Date.UTC(2024, 0, 1) +
                  weekStart * 86400000
                ).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short"
                }),
              actual: weeklyTotals.has(weekStart)
            });
  
          }
  
        }
  
        // ----------------------------------------------------
        // MONTHLY
        // One point per calendar month.
        // Distinct sites are counted uniquely within each month.
        // ----------------------------------------------------
  
        else if (resolution === "monthly") {
  
          const monthlyTotals = new Map();
  
          actualSeries.forEach(function (item) {
  
            let monthStart =
              (Date.UTC(2024, item.month - 1, 1) -
               Date.UTC(2024, 0, 1)) / 86400000;
  
            if (monthStart < axisStart) {
              monthStart += daysInYear;
            }
  
            if (!monthlyTotals.has(monthStart)) {
              monthlyTotals.set(monthStart, {
                records: 0,
                individuals: 0,
                sites: new Set()
              });
            }
  
            const bucket = monthlyTotals.get(monthStart);
  
            bucket.records += item.records;
            bucket.individuals += item.individuals;
  
            item.sites.forEach(function (site) {
              bucket.sites.add(site);
            });
  
          });
  
          const startMonth = new Date(
            Date.UTC(2024, 0, 1) +
            unwrappedStart * 86400000
          ).getUTCMonth();
  
          for (let offset = 0; offset < 13; offset++) {
  
            const monthDate = new Date(
              Date.UTC(2024, startMonth + offset, 1)
            );
  
            let monthStart =
              (monthDate.getTime() -
               Date.UTC(2024, 0, 1)) / 86400000;
  
            if (monthStart < axisStart) {
              monthStart += daysInYear;
            }
  
            if (monthStart > unwrappedEnd) break;
  
            const nextMonthDate = new Date(
              Date.UTC(
                monthDate.getUTCFullYear(),
                monthDate.getUTCMonth() + 1,
                1
              )
            );
  
            let nextMonthStart =
              (nextMonthDate.getTime() -
               Date.UTC(2024, 0, 1)) / 86400000;
  
            if (nextMonthStart < axisStart) {
              nextMonthStart += daysInYear;
            }
  
            const periodStart = Math.max(
              monthStart,
              unwrappedStart
            );
  
            const periodEnd = Math.min(
              nextMonthStart - 1,
              unwrappedEnd
            );
  
            const bucket = monthlyTotals.get(monthStart) || {
              records: 0,
              individuals: 0,
              sites: new Set()
            };
  
            points.push({
              plotDay: (periodStart + periodEnd) / 2,
              value: selectedMeasure.value(bucket),
              label: monthDate.toLocaleDateString("en-GB", {
                month: "long"
              }),
              actual: monthlyTotals.has(monthStart)
            });
  
          }
  
        }
  
        plottedSeries.push({
          species: species,
          year: year,
          points: points
        });
  
      });
  
    });
  
    if (plottedSeries.length === 0) {
      showSeasonalMessage(
        "There are no observations within the selected date range."
      );
      return;
    }
    
    // --------------------------------------------------------
    // Separate overlapping points using ordered horizontal jitter.
    // Only markers move; the underlying dates and values do not.
    // --------------------------------------------------------
    
    const overlappingPoints = new Map();
    
    plottedSeries.forEach(function (series) {
    
      series.points.forEach(function (point) {
    
        // Daily zeroes are not displayed as markers.
        if (point.value === 0) return;
        if (resolution === "daily" && !point.actual) return;
    
        const key = point.plotDay + "|" + point.value;
    
        if (!overlappingPoints.has(key)) {
          overlappingPoints.set(key, []);
        }
    
        overlappingPoints.get(key).push({
          species: series.species,
          year: series.year,
          point: point
        });
    
      });
    
    });
    
    const jitterSpacing = {
      daily: 1.5,
      weekly: 3,
      monthly: 5
    };
    
    overlappingPoints.forEach(function (group) {
    
      if (group.length < 2) return;
    
      // Preserve the selected species order, then year order.
      group.sort(function (a, b) {
    
        const speciesDifference =
          plottedSpecies.indexOf(a.species) -
          plottedSpecies.indexOf(b.species);
    
        if (speciesDifference !== 0) return speciesDifference;
    
        return selectedYears.indexOf(a.year) -
          selectedYears.indexOf(b.year);
    
      });
    
      group.forEach(function (item, index) {
    
        item.point.jitterOffset =
          (index - (group.length - 1) / 2) *
          jitterSpacing[resolution];
    
      });
    
    });
  
    // --------------------------------------------------------
    // Y-axis scaling
    // --------------------------------------------------------
  
    const maximum = Math.max(
      0,
      ...plottedSeries.flatMap(series =>
        series.points.map(point => point.value)
      )
    );
  
    const axisMaximum = Math.max(1, Math.ceil(maximum * 1.1));
  
    const yPosition = function (value) {
      return topMargin + plotHeight -
        (value / axisMaximum) * plotHeight;
    };
  
    // --------------------------------------------------------
    // SVG
    // --------------------------------------------------------
  
    const svg = createSvgElement("svg", {
      viewBox: `0 0 ${chartWidth} ${chartHeight}`,
      width: "100%",
      role: "img",
      "aria-label":
        selectedMeasure.label + " by " + resolution +
        " across the selected seasonal date range"
    });
  
    svg.style.display = "block";
    svg.style.width = "100%";
    svg.style.height = "auto";
  
    // Horizontal grid lines and Y-axis labels.
    const tickCount = 4;
  
    for (let i = 0; i <= tickCount; i++) {
  
      const value = axisMaximum * i / tickCount;
      const y = yPosition(value);
  
      svg.appendChild(createSvgElement("line", {
        x1: leftMargin,
        y1: y,
        x2: chartWidth - rightMargin,
        y2: y,
        stroke: "#deded8",
        "stroke-width": 1
      }));
  
      svg.appendChild(createSvgElement("text", {
        x: leftMargin - 9,
        y: y + 4,
        fill: "#666b65",
        "font-size": mobile ? 10 : 12,
        "text-anchor": "end"
      }, formatNumber(Math.round(value))));
  
    }
  
    // --------------------------------------------------------
    // Month labels and vertical reference lines.
    // Only months intersecting the selected date range appear.
    // --------------------------------------------------------
  
    const startCalendarDate = new Date(
      Date.UTC(2024, 0, 1) +
      unwrappedStart * 86400000
    );
  
    for (let offset = 0; offset < 13; offset++) {
  
      const monthDate = new Date(
        Date.UTC(
          startCalendarDate.getUTCFullYear(),
          startCalendarDate.getUTCMonth() + offset,
          1
        )
      );
  
      let monthStart =
        (monthDate.getTime() -
         Date.UTC(2024, 0, 1)) / 86400000;
  
      if (monthStart < axisStart) {
        monthStart += daysInYear;
      }
  
      if (monthStart > unwrappedEnd) break;
  
      const tickDay = Math.max(monthStart, unwrappedStart);
      const x = xPosition(tickDay);
  
      svg.appendChild(createSvgElement("line", {
        x1: x,
        y1: topMargin,
        x2: x,
        y2: topMargin + plotHeight,
        stroke: "#eeeeea",
        "stroke-width": 1
      }));
  
      svg.appendChild(createSvgElement("text", {
        x: x,
        y: chartHeight - bottomMargin + 25,
        fill: "#555b55",
        "font-size": mobile ? 9 : 12,
        "text-anchor": "start"
      }, monthDate.toLocaleDateString("en-GB", {
        month: "short"
      })));
  
    }
  
    // Axis titles.
    svg.appendChild(createSvgElement("text", {
      x: chartWidth / 2,
      y: chartHeight - 12,
      fill: "#555b55",
      "font-size": mobile ? 10 : 12,
      "text-anchor": "middle"
    }, "Date"));
  
    svg.appendChild(createSvgElement("text", {
      x: 16,
      y: topMargin + plotHeight / 2,
      fill: "#555b55",
      "font-size": mobile ? 10 : 12,
      "text-anchor": "middle",
      transform:
        `rotate(-90 16 ${topMargin + plotHeight / 2})`
    }, selectedMeasure.axis));
  
    // --------------------------------------------------------
    // Species colours and year line styles
    // --------------------------------------------------------
  
    const speciesColours = [
      "#527b65",
      "#b17b43",
      "#647fa3",
      "#9a6b91",
      "#8a8a45",
      "#bd665e",
      "#4d9290",
      "#8872ad",
      "#a17b59",
      "#607b91"
    ];
  
    const yearLineStyles = [
      "",
      "8 4",
      "2 4",
      "10 3 2 3",
      "5 3"
    ];
  
    // --------------------------------------------------------
    // Draw lines and points.
    // --------------------------------------------------------
  
    plottedSeries.forEach(function (series) {
  
      const speciesIndex = plottedSpecies.indexOf(series.species);
      const yearIndex = selectedYears.indexOf(series.year);
  
      const colour =
        speciesColours[speciesIndex % speciesColours.length];
  
      const dash =
        yearLineStyles[yearIndex % yearLineStyles.length];
  
      const points = series.points;
  
      if (points.length > 1) {
  
        const pathData = points.map(function (point, index) {
  
          return (index === 0 ? "M" : "L") +
            (xPosition(point.plotDay) + (point.jitterOffset || 0)) + " " +
            yPosition(point.value);
  
        }).join(" ");
  
        svg.appendChild(createSvgElement("path", {
          d: pathData,
          fill: "none",
          stroke: colour,
          "stroke-width": 2,
          "stroke-dasharray": dash,
          "stroke-linejoin": "round",
          "stroke-linecap": "round"
        }));
  
      }
  
      points.forEach(function (point) {
  
        // Avoid hundreds of zero-value markers in daily view.
        // The zero values remain part of the continuous line.
        if (
          resolution === "daily" &&
          !point.actual
        ) return;
  
        const circle = createSvgElement("circle", {
          cx: xPosition(point.plotDay) + (point.jitterOffset || 0),
          cy: yPosition(point.value),
          r: 4,
          fill: colour,
          stroke: "#ffffff",
          "stroke-width": 1
        });
  
        circle.appendChild(createSvgElement(
          "title",
          {},
          series.species + " | " + series.year +
          " | " + point.label +
          ": " + formatNumber(point.value)
        ));
  
        svg.appendChild(circle);
  
      });
  
    });
  
    chartContainer.appendChild(svg);
  
    // --------------------------------------------------------
    // Species legend
    // --------------------------------------------------------
  
    const legend = document.createElement("div");
  
    legend.style.display = "flex";
    legend.style.flexWrap = "wrap";
    legend.style.gap = "0.6rem 1.2rem";
    legend.style.marginTop = "1rem";
    legend.style.fontSize = "0.85rem";
  
    plottedSpecies.forEach(function (species, index) {
  
      const item = document.createElement("span");
  
      const swatch = document.createElement("span");
      swatch.style.display = "inline-block";
      swatch.style.width = "12px";
      swatch.style.height = "12px";
      swatch.style.borderRadius = "50%";
      swatch.style.background =
        speciesColours[index % speciesColours.length];
      swatch.style.marginRight = "0.4rem";
  
      item.appendChild(swatch);
      item.appendChild(document.createTextNode(species));
      legend.appendChild(item);
  
    });
  
    detailsContainer.appendChild(legend);
  
    // --------------------------------------------------------
    // Year legend
    // --------------------------------------------------------
  
    const yearLegend = document.createElement("div");
  
    yearLegend.style.display = "flex";
    yearLegend.style.flexWrap = "wrap";
    yearLegend.style.gap = "0.6rem 1.2rem";
    yearLegend.style.marginTop = "0.6rem";
    yearLegend.style.fontSize = "0.85rem";
  
    selectedYears.forEach(function (year, index) {

      const item = document.createElement("span");
      item.style.display = "inline-flex";
      item.style.alignItems = "center";
      item.style.gap = "0.4rem";
    
      const dash =
        yearLineStyles[index % yearLineStyles.length];
    
      const line = createSvgElement("svg", {
        width: 32,
        height: 10,
        viewBox: "0 0 32 10",
        style: "display: inline-block; overflow: visible;"
      });
    
      line.appendChild(createSvgElement("line", {
        x1: 0,
        y1: 5,
        x2: 32,
        y2: 5,
        stroke: "#555b55",
        "stroke-width": 2,
        "stroke-dasharray": dash || "none"
      }));
    
      item.appendChild(line);
      item.appendChild(document.createTextNode(year));
      yearLegend.appendChild(item);
    
    });
  
    detailsContainer.appendChild(yearLegend);
  
    // --------------------------------------------------------
    // Methodological notes
    // --------------------------------------------------------
  
    const resolutionLabels = {
      monthly: "monthly",
      weekly: "weekly",
      daily: "daily"
    };
  
    const note = document.createElement("p");
  
    note.style.marginTop = "1rem";
    note.style.fontSize = "0.85rem";
    note.style.color = "#626a62";
  
    if (measure === "records") {
  
      note.textContent =
        "Values represent " + selectedMeasure.label.toLowerCase() +
        " aggregated by " + resolutionLabels[resolution] +
        ". Multiple records within a period are combined.";
  
    } else if (measure === "individuals") {
  
      note.textContent =
        "Values represent the sum of numerical individual counts " +
        "by " + resolutionLabels[resolution] +
        ". Records without numerical counts contribute no individuals.";
  
      if (estimatedCountPresent) {
        note.textContent +=
          " Estimated counts are included in the totals.";
      }
  
    } else {
  
      note.textContent =
        "Values represent the number of unique named sites recorded " +
        "within each " + resolutionLabels[resolution] +
        " period. A site is counted only once within each period.";
  
    }
  
    note.textContent +=
      " Dates or periods without records are represented by zero.";
  
    note.textContent +=
      " Zero means no records in the dataset, not confirmed absence.";
  
    detailsContainer.appendChild(note);
  
    if (measure === "individuals") {
  
      const coverage = document.createElement("p");
  
      coverage.style.fontSize = "0.85rem";
      coverage.style.color = "#626a62";
  
      coverage.textContent =
        formatNumber(numericalCountRecords) +
        " species records had numerical counts in the selected data.";
  
      detailsContainer.appendChild(coverage);
  
    }
  
  }

  function showSeasonalMessage(messageText) {

    const message = document.createElement("p");
    message.className = "explorer-message";
    message.textContent = messageText;

    chartContainer.appendChild(message);

  }

  // ----------------------------------------------------------
  // Overview: interactive taxonomic composition
  // ----------------------------------------------------------

  function drawOverview(filteredSites) {

    chartContainer.replaceChildren();
    detailsContainer.replaceChildren();

    // Build a set of distinct species remaining after
    // all the shared filters have been applied.
    const selectedSpecies = new Set();

    filteredSites.forEach(function (entry) {
      entry.species.forEach(function (species) {
        if (species.name) {
          selectedSpecies.add(species.name);
        }
      });
    });

    // Group distinct species using the classification catalogue.
    const families = new Map();

    selectedSpecies.forEach(function (name) {

      const classification = speciesClassification.get(
        normaliseSpeciesName(name)
      );

      const family = classification && classification.family
        ? classification.family
        : "Unclassified";

      const subfamily = classification && classification.sub_family
        ? classification.sub_family
        : "Unassigned";

      if (!families.has(family)) {
        families.set(family, new Map());
      }

      const subfamilies = families.get(family);

      if (!subfamilies.has(subfamily)) {
        subfamilies.set(subfamily, []);
      }

      subfamilies.get(subfamily).push(name);

    });

    if (selectedSpecies.size === 0) {

      const message = document.createElement("p");
      message.className = "explorer-message";
      message.textContent =
        "No species match the current filters.";

      chartContainer.appendChild(message);
      return;
    }

    // Restrained palette matching the existing site colours.
    const colours = [
      "#718b78",
      "#b7a477",
      "#8296a5",
      "#a17d91",
      "#9b9b68",
      "#c18465",
      "#648f8c",
      "#8c7ca6",
      "#a0a0a0",
      "#6d8295",
      "#b18b62",
      "#829b86",
      "#bd8b8b",
      "#7c8c65"
    ];

    // Draw a pie chart and its accompanying legend.
    function createPieChart(items, heading, onSliceClick) {

      const wrapper = document.createElement("div");
      wrapper.className = "overview-pie-layout";

      const svg = createSvgElement("svg", {
        viewBox: "0 0 320 320",
        role: "img",
        "aria-label": heading
      });

      svg.style.width = "100%";
      svg.style.maxWidth = onSliceClick ? "460px" : "340px";
      svg.style.height = "auto";
      svg.style.display = "block";
      svg.style.margin = "0 auto";

      const total = items.reduce(
        (sum, item) => sum + item.species.length,
        0
      );

      const cx = 160;
      const cy = 160;
      const radius = 130;

      let currentAngle = -Math.PI / 2;

      items.forEach(function (item, index) {

        const value = item.species.length;
        const fraction = value / total;
        const nextAngle = currentAngle + fraction * Math.PI * 2;

        const colour = colours[index % colours.length];

        let segment;

        // A single category needs a circle rather than
        // an arc whose start and end coordinates coincide.
        if (items.length === 1) {

          segment = createSvgElement("circle", {
            cx: cx,
            cy: cy,
            r: radius,
            fill: colour,
            stroke: "#ffffff",
            "stroke-width": 2
          });

        } else {

          const x1 = cx + radius * Math.cos(currentAngle);
          const y1 = cy + radius * Math.sin(currentAngle);
          const x2 = cx + radius * Math.cos(nextAngle);
          const y2 = cy + radius * Math.sin(nextAngle);

          const largeArc = fraction > 0.5 ? 1 : 0;

          const path = [
            "M", cx, cy,
            "L", x1, y1,
            "A", radius, radius, 0, largeArc, 1, x2, y2,
            "Z"
          ].join(" ");

          segment = createSvgElement("path", {
            d: path,
            fill: colour,
            stroke: "#ffffff",
            "stroke-width": 2
          });

        }

        const percentage = fraction * 100;

        const speciesList = item.species
          .slice()
          .sort((a, b) => a.localeCompare(b, "en-GB"));

        const tooltip =
          item.name + "\n" +
          value + " species (" +
          percentage.toFixed(1) + "%)\n\n" +
          speciesList.join(", ");

        segment.appendChild(
          createSvgElement("title", {}, tooltip)
        );

        if (onSliceClick) {

          segment.style.cursor = "pointer";

          segment.addEventListener("click", function () {
            onSliceClick(item.name);
          });

        }

        svg.appendChild(segment);

        currentAngle = nextAngle;

      });

      wrapper.appendChild(svg);

      // Legend and species counts.
      const legend = document.createElement("div");
      legend.className = "overview-pie-legend";

      items.forEach(function (item, index) {

        const row = document.createElement("div");
        row.className = "overview-pie-legend-item";

        const swatch = document.createElement("span");
        swatch.className = "overview-pie-swatch";
        swatch.style.background =
          colours[index % colours.length];

        const label = document.createElement("span");
        label.textContent =
          item.name + " (" + item.species.length + ")";

        row.appendChild(swatch);
        row.appendChild(label);

        legend.appendChild(row);

      });

      wrapper.appendChild(legend);

      return wrapper;
    }

    // Convert a family/sub-family map into chart data.
    function makePieItems(map) {

      return Array.from(map.entries())
        .map(function ([name, species]) {

          return {
            name: name,
            species: Array.isArray(species)
              ? species
              : Array.from(species.values()).flat()
          };

        })
        .sort(function (a, b) {
          return a.name.localeCompare(b.name, "en-GB");
        });

    }

    // Display a family breakdown in a popup.
    function showFamilyPopup(family) {

      overviewPopupFamily = family;

      const subfamilies = families.get(family);

      if (!subfamilies) return;

      const overlay = document.createElement("div");
      overlay.className = "overview-popup-overlay";

      overlay.style.position = "fixed";
      overlay.style.inset = "0";
      overlay.style.zIndex = "10000";
      overlay.style.background = "rgba(25, 30, 25, 0.55)";
      overlay.style.display = "flex";
      overlay.style.alignItems = "center";
      overlay.style.justifyContent = "center";
      overlay.style.padding = "1rem";

      const panel = document.createElement("div");
      panel.className = "overview-popup";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-label", family + " sub-family breakdown");

      panel.style.background = "#ffffff";
      panel.style.color = "#343b35";
      panel.style.width = "min(680px, 100%)";
      panel.style.maxHeight = "85vh";
      panel.style.overflowY = "auto";
      panel.style.padding = "1.5rem";
      panel.style.borderRadius = "12px";
      panel.style.boxShadow = "0 8px 35px rgba(0,0,0,0.25)";

      const header = document.createElement("div");
      header.style.display = "flex";
      header.style.justifyContent = "space-between";
      header.style.alignItems = "center";
      header.style.gap = "1rem";

      const title = document.createElement("h3");
      title.textContent = family;
      title.style.margin = "0";

      const closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.textContent = "Close";
      closeButton.className = "button button-secondary";
      closeButton.setAttribute("aria-label", "Close family breakdown");

      function escapePopup(event) {
        if (event.key === "Escape") {
          closePopup();
        }
      }

      function closePopup() {
        document.removeEventListener("keydown", escapePopup);
        overlay.remove();
        overviewPopupFamily = null;
        overviewPopupClose = null;
      }

      closeButton.addEventListener("click", closePopup);

      header.appendChild(title);
      header.appendChild(closeButton);
      panel.appendChild(header);

      const count = Array.from(subfamilies.values())
        .reduce((sum, names) => sum + names.length, 0);

      const summary = document.createElement("p");
      summary.textContent =
        count + " distinct species across " +
        subfamilies.size + " sub-families.";

      panel.appendChild(summary);

      const subfamilyItems = makePieItems(subfamilies);

      panel.appendChild(
        createPieChart(subfamilyItems, family + " sub-families", null)
      );

      // Show the species belonging to each sub-family.
      const speciesDetails = document.createElement("div");
      speciesDetails.className = "overview-subfamily-details";

      subfamilyItems.forEach(function (item) {

        const section = document.createElement("section");

        const heading = document.createElement("h4");
        heading.textContent =
          item.name + " (" + item.species.length + ")";

        const list = document.createElement("p");
        list.textContent = item.species
          .slice()
          .sort((a, b) => a.localeCompare(b, "en-GB"))
          .join(", ");

        section.appendChild(heading);
        section.appendChild(list);
        speciesDetails.appendChild(section);

      });

      panel.appendChild(speciesDetails);
      overlay.appendChild(panel);

      overlay.addEventListener("click", function (event) {
        if (event.target === overlay) {
          closePopup();
        }
      });

      overviewPopupClose = closePopup;
      document.addEventListener("keydown", escapePopup);

      chartContainer.appendChild(overlay);

      closeButton.focus();

    }

    // If a family is selected in the shared filter,
    // show its sub-family composition directly.
    const selectedFamily = familySelect.value;

    if (selectedFamily !== "all") {

      const subfamilies = families.get(selectedFamily);

      const heading = document.createElement("h3");
      heading.textContent =
        "Sub-family composition: " + selectedFamily;

      chartContainer.appendChild(heading);

      if (!subfamilies || subfamilies.size === 0) {

        const message = document.createElement("p");
        message.textContent =
          "No sub-family classifications are available for this selection.";

        chartContainer.appendChild(message);
        return;
      }

      const items = makePieItems(subfamilies);

      chartContainer.appendChild(
        createPieChart(items, "Sub-families within " + selectedFamily, null)
      );

      return;
    }

    // Otherwise, show the overall family composition.
    const heading = document.createElement("h3");
    heading.textContent = "Species by family";

    chartContainer.appendChild(heading);

    const familyItems = makePieItems(families);

    chartContainer.appendChild(
      createPieChart(
        familyItems,
        "Species by family",
        showFamilyPopup
      )
    );

    const note = document.createElement("p");
    note.style.marginTop = "1rem";
    note.style.fontSize = "0.85rem";
    note.style.color = "#626a62";
    note.textContent =
      "Each species is counted once, regardless of how many records " +
      "it has. Select a family segment to see its sub-family breakdown.";

    detailsContainer.appendChild(note);

    // Keep an open popup synchronised with the current filters.
    if (
      overviewPopupFamily &&
      families.has(overviewPopupFamily)
    ) {
      showFamilyPopup(overviewPopupFamily);
    } else {
      overviewPopupFamily = null;
    }

  }
  
  // ----------------------------------------------------------
  // Update analysis information
  // ----------------------------------------------------------

  function updateAnalysis(filteredSites) {

    const selectedAnalysis = analysisSelect.value;
    const analysis = analyses[selectedAnalysis] || analyses.overview;
    seasonalControls.hidden = selectedAnalysis !== "phenology";

    analysisTitle.textContent = analysis.title;
    analysisDescription.textContent = analysis.description;

    if (selectedAnalysis === "overview") {

      drawOverview(filteredSites);
      return;

    }
    
    if (selectedAnalysis === "species") {

      drawSpeciesRanking(filteredSites);
      return;

    }

    if (selectedAnalysis === "phenology") {
      drawSeasonalTrends(filteredSites);
      return;
    }
    
    chartContainer.replaceChildren();
    detailsContainer.replaceChildren();

    const message = document.createElement("p");
    message.className = "explorer-message";

    message.textContent =
      selectedAnalysis === "overview"
        ? "Your data is loaded. Interactive visualisations are coming next."
        : "This analysis is ready for development.";

    chartContainer.appendChild(message);

  }

  // ----------------------------------------------------------
  // Refresh the Explorer
  // ----------------------------------------------------------

  function refreshExplorer() {

    if (!dataset) return;

    const filteredSites = getFilteredSites();

    updateStatistics(filteredSites);
    updateFilterSummary(filteredSites);
    updateAnalysis(filteredSites);

  }

  // ----------------------------------------------------------
  // Reset filters
  // ----------------------------------------------------------

  function resetFilters() {

    startDateInput.value = "";
    endDateInput.value = "";
  
    speciesContainer.querySelectorAll(
      "input[type='checkbox']"
    ).forEach(function (checkbox) {
      checkbox.checked = false;
    });
  
    yearContainer.querySelectorAll(
      "input[type='checkbox']"
    ).forEach(function (checkbox) {
      checkbox.checked = false;
    });
  
    sourceSelect.value = "";
    groupSelect.value = "";
  
    // Reset the seasonal chart controls.
    seasonalMeasureSelect.value = "records";
    seasonalResolutionSelect.value = "monthly";
  
    // Reset the species ranking measure.
    rankingMeasure = "records";
  
    categorySelect.value = "all";
    geographySelect.value = "all";
    familySelect.value = "all";
    subfamilySelect.value = "all";
  
    reconcileFilters(null);

    if (overviewPopupClose) {
      overviewPopupClose();
    } else {
      overviewPopupFamily = null;
    }

    refreshExplorer();
  
  }

  // ----------------------------------------------------------
  // Update dropdown labels
  // ----------------------------------------------------------

  function updateSpeciesDropdownLabel() {
    const label = document.getElementById("species-dropdown-label");
  
    if (!label) return;
  
    const selected = speciesContainer.querySelectorAll(
      "input[type='checkbox']:checked"
    ).length;
  
    if (selected === 0) {
      label.textContent = "All species";
    } else if (selected === 1) {
      label.textContent = "1 species selected";
    } else {
      label.textContent = selected + " species selected";
    }
  }

  function updateYearDropdownLabel() {
  
    const label = document.getElementById("year-dropdown-label");
  
    if (!label) return;
  
    const selected = yearContainer.querySelectorAll(
      "input[type='checkbox']:checked"
    ).length;
  
    if (selected === 0) {
      label.textContent = "All years";
    } else if (selected === 1) {
      label.textContent = "1 year selected";
    } else {
      label.textContent = selected + " years selected";
    }
  
  }
  
  // ----------------------------------------------------------
  // Event listeners
  // ----------------------------------------------------------
  
  function applyFilterChange(anchor) {

    if (overviewPopupClose) {
      overviewPopupClose();
    }

    reconcileFilters(anchor);
    refreshExplorer();

  }
  
  // Dates: retain both date values and adapt the other filters.
  startDateInput.addEventListener("change", function () {
    applyFilterChange("dates");
  });
  
  endDateInput.addEventListener("change", function () {
    applyFilterChange("dates");
  });
  
  // Species.
  speciesContainer.addEventListener("change", function () {
    applyFilterChange("species");
  });
  
  // Years.
  yearContainer.addEventListener("change", function () {
    applyFilterChange("years");
  });
  
  // Data source.
  sourceSelect.addEventListener("change", function () {
    applyFilterChange("source");
  });
  
  // Classification filters.
  categorySelect.addEventListener("change", function () {
    applyFilterChange("category");
  });
  
  geographySelect.addEventListener("change", function () {
    applyFilterChange("geography");
  });
  
  familySelect.addEventListener("change", function () {
    applyFilterChange("family");
  });
  
  subfamilySelect.addEventListener("change", function () {
    applyFilterChange("subfamily");
  });
  
  // Analysis selector.
  analysisSelect.addEventListener("change", function () {

    if (overviewPopupClose) {
      overviewPopupClose();
    }

    refreshExplorer();

  });
  
  resetButton.addEventListener("click", resetFilters);

  // Seasonal measure selector.
  seasonalMeasureSelect.addEventListener("change", refreshExplorer);
  seasonalResolutionSelect.addEventListener("change", refreshExplorer);
  
  // Close both dropdowns when clicking outside them.
  const speciesDropdown = document.querySelector(".species-dropdown:not(.year-dropdown)");
  const yearDropdown = document.querySelector(".year-dropdown");
  
  document.addEventListener("click", function (event) {
  
    if (
      speciesDropdown &&
      speciesDropdown.open &&
      !speciesDropdown.contains(event.target)
    ) {
      speciesDropdown.open = false;
    }
  
    if (
      yearDropdown &&
      yearDropdown.open &&
      !yearDropdown.contains(event.target)
    ) {
      yearDropdown.open = false;
    }
  
  });
  
  // ----------------------------------------------------------
  // Load the JSON dataset
  // ----------------------------------------------------------

  async function loadDataset() {

    try {

      const response = await fetch(dataUrl);

      if (!response.ok) {
        throw new Error("Could not load the dataset.");
      }

      dataset = await response.json();

      if (!Array.isArray(dataset.posts)) {
        throw new Error("The dataset does not contain a valid posts array.");
      }
      
      if (!Array.isArray(dataset.species_catalogue)) {
        throw new Error("The dataset does not contain a valid species catalogue.");
      }
      
      // Build a lookup using normalised species names.
      speciesClassification = new Map();
      
      dataset.species_catalogue.forEach(function (species) {
      
        speciesClassification.set(
          normaliseSpeciesName(species.species_name),
          species
        );
      
      });
      
      populateClassificationFilters();
      
      // Check that every observed species has a classification.
      const observedSpecies = getAllSpecies(dataset.posts);
      
      const unclassifiedSpecies = observedSpecies.filter(function (name) {
        return !speciesClassification.has(normaliseSpeciesName(name));
      });
      
      if (unclassifiedSpecies.length > 0) {
        console.warn(
          "Species missing from the classification catalogue:",
          unclassifiedSpecies
        );
      }
      
      populateFilters();
      reconcileFilters(null);
      loadingMessage.hidden = true;

      errorMessage.hidden = true;

      refreshExplorer();

    } catch (error) {

      console.error("Butterfly Diaries Explorer:", error);

      loadingMessage.hidden = true;
      errorMessage.hidden = false;

      errorMessage.textContent =
        "Sorry, the data could not be loaded. Please check the dataset and try again.";

    }

  }

  loadDataset();

});
