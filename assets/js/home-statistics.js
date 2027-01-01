document.addEventListener("DOMContentLoaded", async function () {

  const statistics = document.getElementById("home-statistics");

  if (!statistics) return;

  const dataUrl = statistics.dataset.sourceUrl;

  const speciesElement = document.getElementById("home-stat-species");
  const recordsElement = document.getElementById("home-stat-records");
  const individualsElement = document.getElementById("home-stat-individuals");
  const sitesElement = document.getElementById("home-stat-sites");
  const breakdownElement = document.getElementById("home-stat-species-breakdown");

  function normaliseSpeciesName(name) {
    return String(name || "")
      .replace(/[‘’]/g, "'")
      .replace(/[–—]/g, "-")
      .trim()
      .toLowerCase();
  }

  function getSpeciesGroup(species, classification) {

    const entry = classification.get(
      normaliseSpeciesName(species)
    );

    if (!entry) return "other";

    if (entry.category === "moth") {
      return "moths";
    }

    if (
      entry.seen_uk === "yes"
    ) {
      return "uk";
    }

    if (
      entry.seen_uk === "no" &&
      entry.seen_non_uk === "yes"
    ) {
      return "non-uk";
    }

    return "other";
  }

  try {

    const response = await fetch(dataUrl);

    if (!response.ok) {
      throw new Error("Unable to load the butterfly records.");
    }

    const dataset = await response.json();

    if (
      !Array.isArray(dataset.posts) ||
      !Array.isArray(dataset.species_catalogue)
    ) {
      throw new Error("The butterfly dataset has an unexpected structure.");
    }

    // Build the same species classification lookup used by the explorer.

    const speciesClassification = new Map();

    dataset.species_catalogue.forEach(function (species) {

      speciesClassification.set(
        normaliseSpeciesName(species.species_name),
        species
      );

    });

    // Collect the complete, unfiltered dataset.

    const allSpecies = new Set();
    const allSites = new Set();

    let speciesRecords = 0;
    let individuals = 0;

    const ukButterflies = new Set();
    const nonUkButterflies = new Set();
    const moths = new Set();

    dataset.posts.forEach(function (post) {

      if (!Array.isArray(post.sites)) return;

      post.sites.forEach(function (site) {

        if (site.name) {
          allSites.add(site.name);
        }

        if (!Array.isArray(site.species)) return;

        site.species.forEach(function (species) {

          if (!species.name) return;

          const name = species.name;

          // Distinct species recorded.

          allSpecies.add(name);

          // One record for each species occurrence at a site.

          speciesRecords++;

          // Include all finite numerical counts, including estimates.

          if (
            typeof species.count === "number" &&
            Number.isFinite(species.count)
          ) {
            individuals += species.count;
          }

          // Species classification uses distinct species names.

          const group = getSpeciesGroup(
            name,
            speciesClassification
          );

          if (group === "uk") {
            ukButterflies.add(name);
          } else if (group === "non-uk") {
            nonUkButterflies.add(name);
          } else if (group === "moths") {
            moths.add(name);
          }

        });

      });

    });

    // Update the headline statistics.

    speciesElement.textContent =
      allSpecies.size.toLocaleString("en-GB") +
      " (" +
      ukButterflies.size.toLocaleString("en-GB") +
      ")";

    recordsElement.textContent =
      speciesRecords.toLocaleString("en-GB");

    individualsElement.textContent =
      individuals.toLocaleString("en-GB");

    sitesElement.textContent =
      allSites.size.toLocaleString("en-GB");

    // Populate the species breakdown.

    const breakdown = [
      {
        label: "UK butterflies",
        count: ukButterflies.size
      },
      {
        label: "Non-UK butterflies",
        count: nonUkButterflies.size
      },
      {
        label: "Moths",
        count: moths.size
      }
    ];

    breakdownElement.replaceChildren();

    breakdown.forEach(function (item) {

      const li = document.createElement("li");

      li.textContent =
        item.label + ": " +
        item.count.toLocaleString("en-GB");

      breakdownElement.appendChild(li);

    });

  } catch (error) {

    console.error("Homepage statistics:", error);

    [
      speciesElement,
      recordsElement,
      individualsElement,
      sitesElement
    ].forEach(function (element) {
      element.textContent = "—";
    });

    breakdownElement.replaceChildren();

  }

});