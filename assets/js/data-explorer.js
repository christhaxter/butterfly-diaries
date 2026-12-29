/* ============================================================
   Butterfly Diaries - Data Explorer
   Initial version: data loading, filters and headline statistics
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
  const speciesSelect = document.getElementById("filter-species");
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
        "Compare species by the frequency with which they have been recorded."
    },

    phenology: {
      title: "Seasonal patterns",
      description:
        "Investigate when different species are recorded throughout the year."
    },

    sites: {
      title: "Sites and locations",
      description:
        "Explore the distribution of records across the places you have visited."
    }
  };

  // ----------------------------------------------------------
  // Data storage
  // ----------------------------------------------------------

  let dataset = null;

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

  // ----------------------------------------------------------
  // Populate filter controls
  // ----------------------------------------------------------

  function populateFilters() {

    const speciesNames = getAllSpecies(dataset.posts);

    speciesNames.forEach(function (name) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      speciesSelect.appendChild(option);
    });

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

  function getFilteredSites() {

    const startDate = startDateInput.value;
    const endDate = endDateInput.value;
    const selectedSpecies = speciesSelect.value;
    const selectedSource = sourceSelect.value;

    const filteredSites = [];

    dataset.posts.forEach(function (post) {

      // All current records come from the diary.
      if (selectedSource && selectedSource !== "diary") return;

      (post.sites || []).forEach(function (site) {

        const siteDate = getSiteDate(site, post);

        if (startDate && (!siteDate || siteDate < startDate)) return;
        if (endDate && (!siteDate || siteDate > endDate)) return;

        let species = site.species || [];

        if (selectedSpecies) {
          species = species.filter(function (item) {
            return item.name === selectedSpecies;
          });
        }

        // When a species filter is active, exclude sites
        // where that species was not recorded.
        if (selectedSpecies && species.length === 0) return;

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

    return {
      species: speciesNames.size,
      records: speciesRecords,
      individuals: individuals,
      sites: siteNames.size
    };
  }

  // ----------------------------------------------------------
  // Update headline statistics
  // ----------------------------------------------------------

  function updateStatistics(filteredSites) {

    const stats = calculateStatistics(filteredSites);

    statSpecies.textContent = formatNumber(stats.species);
    statRecords.textContent = formatNumber(stats.records);
    statIndividuals.textContent = formatNumber(stats.individuals);
    statSites.textContent = formatNumber(stats.sites);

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
  // Update analysis information
  // ----------------------------------------------------------

  function updateAnalysis() {

    const selectedAnalysis = analysisSelect.value;
    const analysis = analyses[selectedAnalysis] || analyses.overview;

    analysisTitle.textContent = analysis.title;
    analysisDescription.textContent = analysis.description;

    // Charts will be added in the next development stage.
    chartContainer.replaceChildren();

    const message = document.createElement("p");
    message.className = "explorer-message";
    message.textContent =
      selectedAnalysis === "overview"
        ? "Your data is loaded. Interactive visualisations are coming next."
        : "This analysis is ready for development.";

    chartContainer.appendChild(message);

    detailsContainer.replaceChildren();

  }

  // ----------------------------------------------------------
  // Refresh the Explorer
  // ----------------------------------------------------------

  function refreshExplorer() {

    if (!dataset) return;

    const filteredSites = getFilteredSites();

    updateStatistics(filteredSites);
    updateFilterSummary(filteredSites);
    updateAnalysis();

  }

  // ----------------------------------------------------------
  // Reset filters
  // ----------------------------------------------------------

  function resetFilters() {

    startDateInput.value = "";
    endDateInput.value = "";
    speciesSelect.value = "";
    sourceSelect.value = "";
    groupSelect.value = "";

    refreshExplorer();

  }

  // ----------------------------------------------------------
  // Event listeners
  // ----------------------------------------------------------

  startDateInput.addEventListener("change", refreshExplorer);
  endDateInput.addEventListener("change", refreshExplorer);
  speciesSelect.addEventListener("change", refreshExplorer);
  sourceSelect.addEventListener("change", refreshExplorer);
  analysisSelect.addEventListener("change", refreshExplorer);
  resetButton.addEventListener("click", resetFilters);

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

      populateFilters();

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
