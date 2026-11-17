// --------------------------------
// -----MAP INITIALIZATION---------
// --------------------------------

// create map
const map = L.map('map', {
  // give it inertia so it feels good
  inertia: true,
  // disable default zoom control so that we can change where it is
  zoomControl: false,
  // set max zoom because of CAWM limitations
  maxZoom: 11,
// set view and zoom to correct area so (most of) the points are in frame when the map loads
}).setView([40, 16], 5);

// create Consortium of Ancient World Mappers layer (better for a map of the ancient world)
const overlay = L.tileLayer('https://cawm.lib.uiowa.edu/tiles/{z}/{x}/{y}.png', {
  // proper attribution
  attribution: '&copy; <a href="https://cawm.lib.uiowa.edu/index.html" target="_blank">Consortium of Ancient World Mappers</a>'
// add CAWM layer to the map layer
}).addTo(map);

// --------------------------------
// -----GEOJSON LAYERS-------------
// --------------------------------

// create dioceses layer group
const dioceses = L.geoJSON(diocesesGeoJSON, {
  // set style
  style: {
    color: "black",
    fillOpacity: 0,
    fillColor: "blue"
  },
  // for each feature in the geoJSON
  onEachFeature: (feature, layer) => {
    // create an empty array to store entries whose territory is this diocese
    feature.properties.entries = [];
    // create a string to be used in the search bar
    feature.properties.searchName = "Diocese of "+feature.properties.name;
  },
  // set chosen false and geoType to diocese. used with choose functions
  chosen: false,
  highlighted: false,
  geoType: 'diocese'
// add dioceses layer to the map
})

// create provinces layer group
const provinces = L.geoJSON(provincesGeoJSON, {
  // set style
  style: {
    color: "black",
    weight: 1,
    fillOpacity: 0,
    fillColor: "orange"
  },
  // for each feature in the geoJSON
  onEachFeature: (feature, layer) => {
    // event listeners for hovering and clicking on the layer
    layer.on({
      mouseover: MouseOverLayer,
      mouseout: MouseOutLayer,
      click: ClickLayer
    });
    // create an empty array to store entries whose territory is this province
    feature.properties.entries = [];
    // create a string to be used in the search bar
    feature.properties.searchName = "Province of "+feature.properties.name;
  },
  // set chosen false and geoType to province. used with choose functions
  chosen: false,
  highlighted: false,
  geoType: 'province'
// add provinces layer to the map
})

// create areas layer group for linefeatures
const areas = L.geoJSON(areasGeoJSON, {
  // set style
  style: {
    zIndex: 4
  },
  // for each feature in the geoJSON
  onEachFeature: (feature, layer) => {
    // create an empty array to store entries whose territory is this area
    feature.properties.entries = [];
    // create a string to be used in the search bar
    feature.properties.searchName = feature.properties.name;
  },
  // set chosen false and geoType to area. used with choose functions
  chosen: false,
  highlighted: false,
  geoType: 'area'
})

// create places layer group for pointfeatures
const places = L.geoJSON(pointsGeoJSON, {
  markersInheritOptions: true,
  style: {
    zIndex: 1000,
  },
  // for each feature in the geoJSON
  onEachFeature: (feature, layer) => {
    // create an empty array to store entries whose territory is this place
    feature.properties.entries = [];
    // create a string to be used in the search bar
    feature.properties.searchName = feature.properties.name;
  },
  // set chosen false and geoType to place. used with choose functions
  chosen: false,
  highlighted: false,
  geoType: 'place'
});

// create a layer group that contains both dioceses and provinces for the search bar
const allLayers = L.layerGroup([provinces, dioceses, areas, places]);

function ClearAllLayers() {
  map.removeLayer(areas);
  map.removeLayer(places);
  map.removeLayer(dioceses);
  map.removeLayer(provinces);
};

// --------------------------------
// -----DATA PROCESSING (DEMO)-----
// --------------------------------

demoJSON.forEach((entry) => {
  if (entry.officialOrunit === "official") {
    entry.name = entry.officialName;
  } else if (entry.officialOrunit === "unit") {
    entry.name = entry.unitName;
  }
  
  entry.chosen = false;
  entry.command = [];
  entry.report = [];
  entry.subdisp = entry.subDispName.split('; ');
});

demoJSON.forEach((entry) => {
  demoJSON.forEach((innerEntry) => {
    if (innerEntry.subdisp.includes(entry.name)) {
      entry.command.push(innerEntry);
      innerEntry.report.push(entry);
    }
  });

  let foundLayer = null;
  
  const matchLayer = (layer) => {
    if (entry.GeometryName === layer.feature.properties.name) {
      foundLayer = layer;
    }
  };

  if (entry.GeometryType === "Diocese") {
    dioceses.eachLayer(matchLayer);
  } else if (entry.GeometryType === "Province") {
    provinces.eachLayer(matchLayer);
  } else if (entry.GeometryType === "Area") {
    areas.eachLayer(matchLayer);
  } else if (entry.GeometryType === "Point") {
    places.eachLayer(matchLayer);
  }

  entry.territory = foundLayer;
  if (entry.territory) {
    entry.territory.feature.properties.entries.push(entry);
  };

  const proxy = L.marker([0,0], {
    opacity: 0, 
    searchName: entry.name,
    proxyEntry: entry
  })

  allLayers.addLayer(proxy);

});

// --------------------------------
// -----LAYER EVENT LISTENERS------
// --------------------------------

// event listener functions for hovering and clicking on the layers
function MouseOverLayer(e) {
  // get the layer that was hovered over
  const layer = e.target;

  // if the layer is not currently chosen
  if (!layer.options.chosen && !layer.options.highlighted) {
    // set its fill opacity to 0.5 to indicate that it is being hovered over
    layer.setStyle({
      fillOpacity: 0.5
    });
  }
};

// event listener function for when the mouse leaves a layer
function MouseOutLayer(e) {
  // get the layer that was hovered over
  const layer = e.target;

  // if the layer is not currently chosen
  if (!layer.options.chosen && !layer.options.highlighted) {
    // set its fill opacity back to 0 to indicate that it is no longer being hovered over
    layer.setStyle({
      fillOpacity: 0
    });
  }
};

// event listener function for when a layer is clicked
function ClickLayer(e) {
  // call the ChooseLayer function with the clicked layer as an argument
  ChooseLayer(e.target);
};

// --------------------------------
// -----SELECTION FUNCTIONS--------
// --------------------------------

function ChooseLayer(layer, territory=false, goingBack=false) {
  ClearChosenLayers();
  commandToggled = false;

  layer.options.chosen = true;
  
  if (layer.options.geoType === 'diocese' || layer.options.geoType === 'province') {
    layer.setStyle({
      fillOpacity: 1
    });
    map.fitBounds(layer.getBounds(), {
      paddingTopLeft: [500, 100],
      paddingBottomRight: [0, 0]
    });
  } 
  
  else if (layer.options.geoType === 'area'){
    map.addLayer(layer);
    map.fitBounds(layer.getBounds(), {
      maxZoom: 8,
      paddingTopLeft: [500, 100],
      paddingBottomRight: [0, 0]
    });
  } 
  
  else if (layer.options.geoType === 'place') {
    map.addLayer(layer);
    map.setView(layer.getLatLng(), 8);
  }
  
  if (!territory) {
    updateInfoPanel({layer: layer}, back=goingBack);
    infoPanel.addTo(map);
  };
};

function ChooseEntry(entry, goingBack=false) {
  ClearChosenEntries();

  entry.chosen = true;

  if (entry.territory) {
    ChooseLayer(entry.territory, territory=true);
  } else {
    ClearChosenLayers();
    commandToggled = false;
  }
  
  updateInfoPanel({entry: entry}, back=goingBack);
  infoPanel.addTo(map);
};

function HighlightLayer(layer) {
  layer.options.highlighted = true;

  if (layer.options.geoType === 'diocese' || layer.options.geoType === 'province') {
    layer.setStyle({
      fillOpacity: 0.5
    });
  } 
  
  else if (layer.options.geoType === 'area'){
    map.addLayer(layer);
  } 
  
  else if (layer.options.geoType === 'place') {
    map.addLayer(layer);
  }
};

function ClearChosenLayers(exception=false) {
  dioceses.eachLayer((l) => {
    if (l === exception) return;
    l.closeTooltip();
    l.unbindTooltip();
    l.options.chosen = false;
    l.options.highlighted = false;
    l.setStyle({
      fillOpacity: 0
    });
  });

  provinces.eachLayer((l) => {
    if (l === exception) return;
    l.closeTooltip();
    l.unbindTooltip();
    l.options.chosen = false;
    l.options.highlighted = false;
    l.setStyle({
      fillOpacity: 0
    });
  });

  areas.eachLayer((l) => {
    if (l === exception) return;
    l.closeTooltip();
    l.unbindTooltip();
    l.options.chosen = false;
    l.options.highlighted = false;
    map.removeLayer(l);
  });

  places.eachLayer((l) => {
    if (l === exception) return;
    l.closeTooltip();
    l.unbindTooltip();
    l.options.chosen = false;
    l.options.highlighted = false;
    map.removeLayer(l);
  })
};

function ClearChosenEntries() {
  demoJSON.forEach((ent) => {
    ent.chosen = false;
  });
};

// --------------------------------
// -----INFO PANEL CONTROL---------
// --------------------------------

// create info panel control
const infoPanel = L.control({ position: 'bottomleft' });

// create a variable to hold the current focus of the info panel (either an entry or a layer)
let infoPanelFocus = {};
// create an empty array to store info panel's focus history so that the user can go back to previous focuses
let focusHistory = [];
// create a variable to hold the body of the info panel so that it can be updated when the focus changes
let infoBody = null;

let commandToggled = false;

// info panel initialization function
infoPanel.onAdd = (map) => {
  //create html div
  const infoContainer = L.DomUtil.create('div', 'panel');

  // disable click and scroll propagation so user can interact with the info panel without affecting the map
  L.DomEvent.disableClickPropagation(infoContainer);
  L.DomEvent.disableScrollPropagation(infoContainer);
  
  //content container
  infoBody = L.DomUtil.create('div', 'panel-body', infoContainer);

  // generate info panel content
  refreshDOM();

  // create close button
  const infoCloseButton = L.DomUtil.create('a', "panel-close-button", infoContainer);
  // set close button content to an "X" and make it a link
  infoCloseButton.innerHTML = '&#215;';
  infoCloseButton.href = '#';

  // add click event listener to close button to remove the info panel from the map when clicked
  L.DomEvent.on(infoCloseButton, 'click', (e) => {
    L.DomEvent.stop(e);
    infoPanel.remove();
    
    ClearChosenEntries();
    ClearChosenLayers();
    infoPanelFocus = {};
    focusHistory = [];
    });

  // return the info panel container
  return infoContainer;
};

// function to update the info panel after it has been initialized
function updateInfoPanel({entry = false, layer = false} = {}, back=false) {
  // if the update is not bacause the back button was clicked
  if (!back) {
    // if the current focus not empty
    if (infoPanelFocus.entry || infoPanelFocus.layer) {
      // add the most recent focus to the focus history
      focusHistory.push(infoPanelFocus);
  }}
  // update the current focus to the entry or layer that was passed to the function
  infoPanelFocus = {entry: entry, layer: layer};
  // refresh the info panel content
  refreshDOM();
};

// function to refresh the info panel content based on the current focus (either an entry or a layer)
function refreshDOM() {
  // if info panel has not been initialized yet, return early
  if (!infoBody) return;
  
  // clear the info panel content
  infoBody.innerHTML = '';
    
  // if the current focus is an entry
  if (infoPanelFocus.entry) {
    // get the entry from the current focus
    const entry = infoPanelFocus.entry;
    
    // create a title for the entry and add it to the info panel
    const entryTitle = L.DomUtil.create('h2', 'entry-title', infoBody);
    entryTitle.innerHTML = entry.name;

    // if the entry has any subordinates
    if (entry.command.length != 0) {
      const showCommandLabel = L.DomUtil.create('label', 'show-command-label', infoBody);
      showCommandLabel.innerHTML = 'Show all subordinates: ';
      showCommandLabel.htmlFor = 'show-command-toggle';
      
      const showCommandToggle = L.DomUtil.create('input', 'show-command-toggle', infoBody);
      showCommandToggle.type = 'checkbox';
      showCommandToggle.id = 'show-command-toggle';

      L.DomEvent.on(showCommandToggle, 'change', (e) => {
        ToggleSubordinates(entry);
      });

      // create a title for the subordinates and add it to the info panel
      const commandTitle = L.DomUtil.create('h3', 'command-title', infoBody);
      commandTitle.innerHTML = 'Commanding:';

      // for each subordinate
      entry.command.forEach((subordinate) => {
        infoLink(subordinate);
      });
    }

    if (entry.report.length != 0) {
      // create a title for the superiors and add it to the info panel
      const reportTitle = L.DomUtil.create('h3', 'report-title', infoBody);
      reportTitle.innerHTML = 'Reporting to:';
      
      // for each superior
      entry.report.forEach((superior) => {
        infoLink(superior);
      });
    }
  }

  // if instead the current focus is a layer
  else if (infoPanelFocus.layer) {
    // get the layer from the current focus
    const layer = infoPanelFocus.layer;

    // create a title for the layer and add it to the info panel
    const layerTitle = L.DomUtil.create('h2', 'layer-title', infoBody);
    layerTitle.innerHTML = layer.feature.properties.name;
    
    // if the layer has a diocese property
    if (layer.feature.properties.diocese) {
      // create a link for the diocese and add it to the info panel
      const dioceseLink = L.DomUtil.create('a', 'diocese-link', infoBody);
      dioceseLink.innerHTML = '<h3>Diocese of '+layer.feature.properties.diocese+'</h3>';
      dioceseLink.href = '#';

      // add a click event listener to the diocese link to update the info panel focus to the diocese when clicked
      L.DomEvent.on(dioceseLink, 'click', e => {
        L.DomEvent.stop(e);
        // find the diocese layer in the dioceses layer group
        ChooseLayer(dioceses.getLayers().find((l) => 
          l.feature.properties.name === layer.feature.properties.diocese));
      });
    }

    // if the layer has any entries 
    if (layer.feature.properties.entries.length != 0) {
      // create a title for the entries and add it to the info panel
      const entriesTitle = L.DomUtil.create('h3', 'entries-title', infoBody);
      entriesTitle.innerHTML = 'Entries:';

      // for each entry in the layer's entries 
      layer.feature.properties.entries.forEach((ent) => {
        infoLink(ent)
      });
    }
  } 

  // this part of the code handles the back button funcitonality
  // if the focus history is not empty
  if (focusHistory.length > 0) {
    // create a back button and add it to the info panel
    const backButton = L.DomUtil.create('a', 'info-back-button', infoBody);
    backButton.innerHTML = '&#9664;';
    backButton.href = '#';

    // click event listener for the back button to go back to the previous focus in the history
    L.DomEvent.on(backButton, 'click', e => {
      L.DomEvent.stop(e);
      // pop the previous focus
      const previousFocus = focusHistory.pop();
      // if the previous focus was an entry, choose that entry
      if (previousFocus.entry) {
        ChooseEntry(previousFocus.entry, goingBack=true);
        // if the previous focus was a layer, choose that layer
      } else if (previousFocus.layer) {
        ChooseLayer(previousFocus.layer, territory=false, goingBack=true);
      }
    })
  }

};

function infoLink(entry) {
// create a link for the superior and add it to the info panel
  const entryLink = L.DomUtil.create('a', 'entry-link', infoBody);
  if (entry.territory) {
    entryLink.innerHTML = entry.name+'<br>';
  } else {
    entryLink.innerHTML = entry.name+' (no territory)<br>';
  }
  entryLink.href = '#';

  // add a click event listener to the superior link to update the info panel focus to the superior when clicked
  L.DomEvent.on(entryLink, 'click', e => {
    L.DomEvent.stop(e);
    ChooseEntry(entry);
  });

  L.DomEvent.on(entryLink, 'mouseover', e => {
    L.DomEvent.stop(e);
    const t = entry.territory;
    if (t && !t.options.chosen && !t.options.highlighted) {
      if (t.options.geoType === 'diocese' || t.options.geoType === 'province') {
        t.setStyle({
          fillOpacity: 0.5
        });
      } 
      else if (t.options.geoType === 'area' || t.options.geoType === 'place') {
        map.addLayer(t);
      }
    }
  });

  L.DomEvent.on(entryLink, 'mouseout', e => {
    L.DomEvent.stop(e);
    const t = entry.territory;
    if (t && !t.options.chosen && !t.options.highlighted) {
      if (t.options.geoType === 'diocese' || t.options.geoType === 'province') {
        t.setStyle({
          fillOpacity: 0
        });
      } else if (t.options.geoType === 'area' || t.options.geoType === 'place') {
        map.removeLayer(t);
      }
    }
  });
};

function ToggleSubordinates(entry) {
  commandToggled = !commandToggled;

  if (!commandToggled) {
    ClearChosenLayers(entry.territory);
    return;
  }

  const geometryShown = [];
  
  entry.command.forEach((subordinate) => {
    if (subordinate.territory && !subordinate.territory.options.chosen) {
      HighlightLayer(subordinate.territory);
      geometryShown.push(subordinate.territory);
    }
  })

  geometryShown.forEach((l) => {
    const tooltipContainer = L.DomUtil.create('div', 'subordinate-tooltip-container');

    L.DomEvent.disableClickPropagation(tooltipContainer);

    l.feature.properties.entries.forEach((y) => {
      if (entry.command.includes(y)) {
        const tooltipLink = L.DomUtil.create('a', 'subordinate-tooltip-link', tooltipContainer);
        tooltipLink.innerHTML = y.name + '<br>';
        tooltipLink.href = '#';

        L.DomEvent.on(tooltipLink, 'click', e => {
          L.DomEvent.stop(e);
          ChooseEntry(y);
        });
      }
    })
    l.bindTooltip(tooltipContainer, {
      interactive: true,
      permanent: true,
      className: "subordinate-tooltip"
    });
  })
};

// --------------------------------
// -----ZOOM CONTROL---------------
// --------------------------------
const zoom = L.control.zoom({position: 'bottomright'}).addTo(map);

// --------------------------------
// -----VIEW MODE CONTROL----------
// --------------------------------
const baseModes = {
  "Province selection mode": L.layerGroup([dioceses, provinces]),
  "Diocese selection mode": L.layerGroup([dioceses]),
  "All points and areas selection mode": L.layerGroup([dioceses, provinces,areas, places])
};

const defineViewControl = L.control.layers(baseModes, null, {position: 'topright', collapsed: false});

defineViewControl.addTo(map);

L.DomUtil.addClass(defineViewControl.getContainer(),"view-control")


// --------------------------------
// -----SEARCH BAR CONTROL---------
// --------------------------------

const searchBar = new L.Control.Search({
  layer: allLayers,
  textPlaceholder: "Search for a geography or an office...",
  initial: false,
  propertyName: "searchName",
  marker: false,
  collapsed: false,
  moveToLocation: () => {}
});

searchBar.on('search:locationfound', (e) => {
  const searchLayer = e.layer;
  if (searchLayer.options.proxyEntry) {
    ChooseEntry(searchLayer.options.proxyEntry);
  } else {
    ChooseLayer(searchLayer);
  }
});

map.addControl(searchBar);

ClearAllLayers();
baseModes["Province selection mode"].addTo(map);
/*
// --------------------------------
// -----TESTING--------------------
// --------------------------------
demoJSON.forEach((ent) => {
  if (ent.name === 'Comes rei militaris Africae') {
    ChooseEntry(ent);
  }
});
*/