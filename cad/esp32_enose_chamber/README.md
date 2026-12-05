# ESP32 E-Nose sensor chamber (FreeCAD macro)

`esp32_enose_chamber.FCMacro` builds a printable body and lid, plus geometry for simulation.

**Tested:** geometry checks pass on FreeCAD 26.3 (headless), also with 2 and 3 sensors and
changed wall and vent sizes (those variants ran before the last exhaust-size change).
**Not tested:** FreeCAD 0.21 / 1.0, the GUI colouring, and both solver studies below.

## 1. Run the macro

1. Open FreeCAD, then **Macro > Macros...**
2. Set **User macros location** to this folder, select `esp32_enose_chamber.FCMacro`, click **Execute**.
   (Or **Create**, paste the file contents, save, then **Macro > Execute macro**.)
3. Show the report: **View > Panels > Report view**. It should end with `RESULT: all checks passed`.

Re-running closes the `SensorChamber` document and rebuilds it, discarding hand edits in it
(including any FEM / CFD setup). To keep a study, **Save As** under a new file and document first,
and set up the study only after the dimensions are final.

## 2. Measure before printing

The defaults are typical values, not your parts. Check these at the top of the script:
`MQ_HEAD_D`, `MQ_HEAD_DROP`, `MQ_SCREW_OFFSETS`, `TH_BODY_X/Y`, `ESP_BOARD_L/W`,
`ESP_HOLE_DX/DY`, `USB_SLOT_W/H`, `CLEAR`.

To export: select `Enclosure_Body`, **File > Export > STL**; repeat for `Enclosure_Lid`.
The lid is displayed raised by `LID_EXPLODE`; that does not affect the STL shape.

## 3. Layout and assembly

Air goes: end-wall inlet > T/H channel > slotted partition > gas bay > side exhaust.
The T/H sensor is upstream of the MQ heaters. The ESP32 bay has a double wall and its own vents.

- MQ and T/H boards sit on top of the lid with the sensing parts hanging through it.
- Wires run from the lid into the ESP32 bay through the lid hole.
- Seal the floor cable notch (foam or silicone), or set `CABLE_W = 0`.
- Airflow is passive. For repeatable gas readings you will likely want a small fan at the exhaust.

## 4. Verify the solids

1. The report lists each shape as `OK`, with one solid each for body, lid and fluid,
   and zero overlap volumes.
2. Select an object, then **Part workbench > Part > Check geometry**. Expect no errors.
3. **View > Clipping view** (or Persistent section) to look inside: slots go right through.
4. The thermal assembly has many solids on purpose. The small "Air" solids of about
   180 mm3 are the air trapped in the screw pilot holes.

## 5. Meshing: fix this first on your PC

On this install `bin\gmsh.exe` cannot start because `libomp140.x86_64.dll` is missing, and
Netgen is not included. Use the official Gmsh instead: download the Windows build from
<https://gmsh.info>, unzip it to a permanent folder, and point **Edit > Preferences > FEM > Gmsh**
at its `gmsh.exe`.

With Gmsh 4.15.2 run from the command line on the default geometry:

| Solid | Max size | Result |
|---|---|---|
| `Sim_FluidDomain` | 4 mm | 24k tetrahedra, no errors |
| `Sim_FluidDomain` | 2 mm | 137k tetrahedra, no errors |
| `Sim_ThermalAssembly` | 4 mm | **fails** (overlapping facets) |
| `Sim_ThermalAssembly` | 3 mm | 155k tetrahedra, all 13 solids, no errors |
| `Sim_ThermalAssembly` | 2 mm | 358k tetrahedra, all 13 solids, 4 ill-shaped |

Meshing from inside FreeCAD 26.3 also worked (headless): fluid at 4 mm (24k tetrahedra) and
thermal at 3 mm (203k tetrahedra).

Once meshing works, check:

- Node and element counts are not zero.
- Every solid is meshed (hide or clip the mesh and look for holes).
- Slots 2 mm wide have 2-3 elements across them.
- Halve the element size and re-solve. Results should change by only a few percent.

## 6. Study A: thermal (FEM workbench, CalculiX)

CalculiX (`ccx.exe`) is present in your install. This study is **conduction only**: air is
treated as a still solid, so there is no airflow or buoyancy. Use it to compare designs
(for example `ISO_GAP = 1` against `5`), not to predict real temperatures.

1. Show `Sim_ThermalAssembly`. Switch to **FEM**, create an **Analysis**.
2. Edit the CalculiX solver: analysis type **thermomech**, then enable pure heat transfer /
   steady state (the property names differ slightly between versions).
3. Add solid materials and pick solids using the `SolidN` map printed in the report:

   | Solids | k (W/m K) | Density (kg/m3) | cp (J/kg K) |
   |---|---|---|---|
   | Body, Lid (PETG) | 0.2 | 1270 | 1200 |
   | ESP32_PCB (FR4) | 0.3 | 1850 | 1100 |
   | Air | 0.026 | 1.2 | 1005 |
   | ESP32_module | 15 (estimate) | 2000 | 800 |
   | MQ heads | 15 (estimate) | 3000 | 600 |

   FreeCAD also asks for elastic values and expansion; any plausible numbers will do here.
4. Heat sources: add a **body heat source** to the ESP32 module and each MQ solid.
   Check the unit in the dialog. The report prints W/m3; if it asks for W/kg, divide by the
   density above. Defaults: 0.5 W for the ESP32, 0.8 W per MQ sensor.
5. Cooling: **heat flux > convection** on all outer faces, film coefficient 7 W/m2 K,
   ambient 293.15 K.
6. **Initial temperature** 293.15 K.
7. Mesh with **Gmsh** from `Sim_ThermalAssembly`: max size 3 mm (4 mm fails), first order to start.
8. Write the input file, run, and read the temperature at the T/H probe point printed
   in the report. Compare it with ambient.

## 7. Study B: airflow (CfdOF workbench)

CfdOF is **not installed**. It also needs OpenFOAM, and I have not checked that it works
with FreeCAD 26.3.

1. **Tools > Addon manager**, install **CfdOF**, restart.
2. **Edit > Preferences > CfdOF**: install or locate OpenFOAM, cfMesh and ParaView,
   then run the dependency checker until it passes.
3. Show `Sim_FluidDomain`, switch to **CfdOF**, create a **CFD Analysis**.
4. Physics: steady, incompressible, isothermal. Start **laminar**; gas bay speeds are low.
5. Fluid: air.
6. Boundaries, using the face numbers printed in the report (they change when parameters change):
   - Inlet faces: velocity inlet, 0.2 m/s (with a fan, use its flow divided by the inlet area).
   - Outlet faces: static pressure outlet, 0 Pa.
   - All other faces: no-slip wall (default).
7. Mesh with cfMesh: base size 2 mm, refinement to about 0.6 mm at the slot faces.
   Run **checkMesh** and require "Mesh OK".
8. Solve until residuals level off (around 1e-4 or lower).
9. In ParaView check that flow reaches every MQ head, that there are no large dead zones,
   and that no flow runs backwards from the gas bay into the T/H channel.

The inlet area is 504 mm2, so 0.2 m/s is about 6 L/min.

## 8. Parts and wired assembly (`enose_assembly.FCMacro`)

Run it like the first macro, from the same folder. It builds two documents:

- `Part1_Components`: ESP32, MQ-135, MQ-136, DHT22, voltage divider, body and lid, each separate.
- `Part2_Assembly`: everything mounted in a two-sensor chamber and wired. Hide `G_Enclosure_Lid`
  or `G_Enclosure_Body` in the tree to see inside.

The component shapes are simplified. Check pin order against the labels on your real boards.

| From | To | Wire colour |
|---|---|---|
| MQ-135 VCC, MQ-136 VCC | ESP32 VIN (5 V) | red |
| MQ-135 GND, MQ-136 GND, divider GND | ESP32 GND | black |
| MQ-135 AO | divider IN1; OUT1 to GPIO34 | yellow |
| MQ-136 AO | divider IN2; OUT2 to GPIO35 | green |
| DHT22 VCC | ESP32 3V3 | orange |
| DHT22 DATA | GPIO4 | blue |
| DHT22 GND | ESP32 GND | black |

- **Do not connect MQ AO straight to the ESP32.** It can reach 5 V. For each channel put
  10 kOhm between AO and the GPIO, and 15 kOhm between the GPIO and GND (5 V becomes 3 V).
- A bare DHT22 needs a 10 kOhm pull-up from DATA to 3V3 (not modelled; many modules include it).
- The MQ heaters draw roughly 150 mA each: use a USB supply of at least 1 A.
- GPIO34 and 35 are on ADC1, which keeps working while Wi-Fi is on.
- Raw ADC counts are not the `Mq-135` / `Mq-136` values the app's models expect.
  Calibrate or convert them to the same scale as the training data.
