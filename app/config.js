// Browser-visible settings only. Never put passwords, client secrets or database URLs here.
export const config = {
  portalUrl: "https://www.arcgis.com",
  oauthClientId: "v31Oa5P4uQqiMIPq", // Public client ID only; never add a client secret.
  // Replace with the item ID of an accessible hosted feature layer.
  hostedFeatureLayerItemId: "11718376f0c94ec2a031e4a8628dc6bc",
  // Reference layers, ordered bottom to top beneath the basins.
  overlayLayers: [
    { itemId: "5d231ae6a912412eb77158fa0fff4e82", layerId: 0, title: "MHFD Boundary", visible: true },
  ],
  // Use layer field names, not aliases; these fields drive search and filters.
  fields: { name: "WatershedName", status: "Status" },
  // Overview fields are requested for each selected project.
  cardFields: [
    { field: "WatershedName", label: "Watershed Name" },
    { field: "FloodRiskID", label: "Flood Risk ID" },
    { field: "SQMI", label: "Area (sq mi)" },
    { field: "Gages", label: "Gages" },
    { field: "StreamLength", label: "Stream Length" },
    { field: "StructureCount", label: "Structure Count" },
    { field: "pctImpervious", label: "Percent Impervious" },
    { field: "BuildingCount", label: "Building Count" },
    { field: "bldgImpactFactorSum", label: "Building Impact Factor Sum" },
    { field: "transImpactFactorSum", label: "Transportation Impact Factor Sum" },
    { field: "pctComplete", label: "Percent Complete" },
  ],
  // Schedule order is preserved; nested entries appear as child milestones.
  scheduleFields: [
    { field: "BeingScoped", label: "Being Scoped" },
    { field: "WorkPlan", label: "Work Plan" },
    { field: "DataCollected", label: "Data Collected" },
    { field: "MeshComplete", label: "Mesh Complete" },
    { field: "MeshQCCheckpoint", label: "Mesh QC Checkpoint", nested: true },
    { field: "StructuresIncorporated", label: "Structures Incorporated" },
    { field: "Structure10pctQC", label: "Structure 10% QC", nested: true },
    { field: "Structure100pctQC", label: "Structure 100% QC", nested: true },
    { field: "PipesIncorporated", label: "Pipes Incorporated" },
    { field: "PipeQCcheckpoint", label: "Pipe QC Checkpoint", nested: true },
    { field: "CalibrationComplete", label: "Calibration Complete" },
    { field: "preCalibration", label: "Pre-Calibration QC", nested: true },
    { field: "postCalibrationQC", label: "Post-Calibration QC", nested: true },
    { field: "StressTested", label: "Stress Tested" },
    { field: "FinalModel", label: "Final Model" },
    { field: "DesignSimulations", label: "Design Simulations" },
    { field: "DraftRiskScores", label: "Draft Risk Scores" },
    { field: "FinalRiskScores", label: "Final Risk Scores" },
  ],
  // Display labels. Coded-value domains are translated to their stored codes automatically.
  statuses: ["Active", "Planned", "Complete"],
  activeStatus: "Active",
  listLimit: 50, // Limits displayed projects, not the queried totals.
  ground: "world-elevation",
  home: { center: [-104.88, 39.8], zoom: 8 },
  storageKey: "atlas-dashboard-v1", // Change for each environment/user policy.
};
