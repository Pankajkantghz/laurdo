import { reviewedExercises } from "./reviewed-exercises.js";
import { freeExerciseDbCatalog } from "./free-exercise-db-catalog.js";
import type { MuscleCategory, MovementFocus } from "../generated/prisma/client.js";

export interface SeedExercise {
  name: string;
  description: string;
  category: MuscleCategory;
  movementFocus?: MovementFocus;
}

const RAW_GLOBAL_EXERCISES: SeedExercise[] = [
  // ==========================================
  // CHEST
  // ==========================================

  {
    name: "Barbell Bench Press",
    description:
      "Flat barbell press targeting chest, front delts, and triceps.",
    category: "CHEST",
    movementFocus: "BENCH_PRESS",
  },
  {
    name: "Incline Barbell Bench Press",
    description: "Incline barbell press emphasizing the upper chest.",
    category: "CHEST",
  },
  {
    name: "Decline Barbell Bench Press",
    description: "Decline barbell press emphasizing the lower chest.",
    category: "CHEST",
  },
  {
    name: "Flat Dumbbell Press",
    description: "Flat dumbbell press targeting the chest.",
    category: "CHEST",
  },
  {
    name: "Incline Dumbbell Press",
    description: "Incline dumbbell press emphasizing the upper chest.",
    category: "CHEST",
  },
  {
    name: "Decline Dumbbell Press",
    description: "Decline dumbbell press emphasizing the lower chest.",
    category: "CHEST",
  },
  {
    name: "Flat Machine Chest Press",
    description: "Machine-based horizontal chest press.",
    category: "CHEST",
  },
  {
    name: "Incline Machine Chest Press",
    description: "Incline machine press targeting the upper chest.",
    category: "CHEST",
  },
  {
    name: "Decline Machine Chest Press",
    description: "Decline machine press targeting the lower chest.",
    category: "CHEST",
  },
  {
    name: "Cable Chest Fly",
    description: "Cable fly targeting the chest muscles.",
    category: "CHEST",
  },
  {
    name: "Low-to-High Cable Fly",
    description: "Upward cable fly emphasizing the upper chest.",
    category: "CHEST",
  },
  {
    name: "High-to-Low Cable Fly",
    description: "Downward cable fly emphasizing the lower chest.",
    category: "CHEST",
  },
  {
    name: "Dumbbell Chest Fly",
    description: "Flat bench dumbbell fly for chest isolation.",
    category: "CHEST",
  },
  {
    name: "Incline Dumbbell Fly",
    description: "Incline dumbbell fly emphasizing the upper chest.",
    category: "CHEST",
  },
  {
    name: "Pec Deck Fly",
    description: "Machine-based chest isolation exercise.",
    category: "CHEST",
  },
  {
    name: "Chest Dips",
    description: "Forward-leaning dips emphasizing the chest.",
    category: "CHEST",
  },
  {
    name: "Weighted Dips",
    description: "Weighted parallel-bar dips for chest and triceps.",
    category: "CHEST",
  },
  {
    name: "Standard Push-ups",
    description: "Bodyweight horizontal pushing exercise.",
    category: "CHEST",
  },
  {
    name: "Diamond Push-ups",
    description: "Close-hand push-ups training the chest with increased triceps involvement.",
    category: "CHEST",
  },
  {
    name: "Archer Push-ups",
    description: "Unilateral-focused bodyweight push-up variation.",
    category: "CHEST",
  },
  {
    name: "Plyometric Push-ups",
    description:
      "Explosive push-ups performed with a powerful upward movement.",
    category: "CHEST",
  },
  {
    name: "Hindu Push-ups (Dand)",
    description:
      "Traditional Indian dynamic push-up combining a dive and upward arch.",
    category: "CHEST",
  },

  {
    name: "Smith Machine Bench Press",
    description: "A flat press with the bar guided by fixed rails.",
    category: "CHEST",
  },
  {
    name: "Incline Smith Machine Bench Press",
    description: "A guided incline press emphasizing the upper chest.",
    category: "CHEST",
  },
  {
    name: "Decline Smith Machine Bench Press",
    description: "A guided decline press emphasizing the lower chest.",
    category: "CHEST",
  },
  {
    name: "Barbell Floor Press",
    description: "A shortened horizontal press with upper arms stopping at floor level.",
    category: "CHEST",
  },
  {
    name: "Dumbbell Floor Press",
    description: "A floor-supported press with independent weights and a limited bottom range.",
    category: "CHEST",
  },
  {
    name: "Single-Arm Dumbbell Bench Press",
    description: "A one-sided press that challenges trunk stability.",
    category: "CHEST",
  },
  {
    name: "Dumbbell Squeeze Press",
    description: "A close dumbbell press with sustained inward pressure.",
    category: "CHEST",
  },
  {
    name: "Decline Dumbbell Fly",
    description: "A decline fly emphasizing the lower chest through an inward arc.",
    category: "CHEST",
  },
  {
    name: "Standing Cable Chest Press",
    description: "A standing horizontal press against two independently loaded cables.",
    category: "CHEST",
  },
  {
    name: "Single-Arm Cable Chest Press",
    description: "A single cable press with an anti-rotation challenge.",
    category: "CHEST",
  },
  {
    name: "Flat Bench Cable Fly",
    description: "A supine chest fly with continuous resistance from low cables.",
    category: "CHEST",
  },
  {
    name: "Incline Cable Fly",
    description: "An incline cable fly emphasizing the upper chest.",
    category: "CHEST",
  },
  {
    name: "Resistance Band Chest Press",
    description: "A standing press using elastic resistance behind the torso.",
    category: "CHEST",
  },
  {
    name: "Resistance Band Chest Fly",
    description: "A standing fly against elastic resistance.",
    category: "CHEST",
  },
  {
    name: "Kettlebell Floor Press",
    description: "A floor press with the load resting against the backs of the forearms.",
    category: "CHEST",
  },
  {
    name: "Plate Squeeze Press",
    description: "A standing plate press that maintains an inward squeeze.",
    category: "CHEST",
  },
  {
    name: "Incline Push-ups",
    description: "An elevated-hand push-up that reduces the load on the arms.",
    category: "CHEST",
  },
  {
    name: "Decline Push-ups",
    description: "A feet-elevated push-up that shifts more load to the upper body.",
    category: "CHEST",
  },
  {
    name: "Knee Push-ups",
    description: "A shorter-lever push-up supported at the knees.",
    category: "CHEST",
  },
  {
    name: "Resistance Band Push-ups",
    description: "A push-up with extra resistance toward the top.",
    category: "CHEST",
  },
  {
    name: "Ring Push-ups",
    description: "A suspended push-up with freely moving handles.",
    category: "CHEST",
  },
  {
    name: "Ring Chest Fly",
    description: "A suspended fly using body angle to adjust leverage.",
    category: "CHEST",
  },
  {
    name: "Ring Dips",
    description: "A chest-focused dip on independently suspended rings.",
    category: "CHEST",
  },
  {
    name: "Assisted Chest Dips",
    description: "A counterbalanced dip that reduces effective body weight.",
    category: "CHEST",
  },

  // ==========================================
  // SHOULDERS
  // ==========================================

  {
    name: "Barbell Military Press",
    description: "Strict standing barbell overhead press.",
    category: "SHOULDER",
  },
  {
    name: "Seated Barbell Shoulder Press",
    description: "Seated barbell overhead shoulder press.",
    category: "SHOULDER",
  },
  {
    name: "Dumbbell Military Press",
    description: "Standing dumbbell overhead press.",
    category: "SHOULDER",
  },
  {
    name: "Seated Dumbbell Shoulder Press",
    description: "Seated dumbbell press targeting the shoulders.",
    category: "SHOULDER",
  },
  {
    name: "Arnold Press",
    description: "Rotational dumbbell shoulder press.",
    category: "SHOULDER",
  },
  {
    name: "Machine Shoulder Press",
    description: "Machine-based overhead shoulder press.",
    category: "SHOULDER",
  },
  {
    name: "Push Press",
    description: "Overhead barbell press using leg drive.",
    category: "SHOULDER",
  },
  {
    name: "Landmine Press",
    description: "Angled barbell press targeting shoulders and upper chest.",
    category: "SHOULDER",
  },
  {
    name: "Single-Arm Landmine Press",
    description: "Unilateral angled barbell shoulder press.",
    category: "SHOULDER",
  },
  {
    name: "Landmine Push Press",
    description: "Explosive landmine press using leg drive.",
    category: "SHOULDER",
  },
  {
    name: "Dumbbell Lateral Raise",
    description: "Dumbbell raise targeting lateral deltoids.",
    category: "SHOULDER",
  },
  {
    name: "Cable Lateral Raise",
    description: "Cable isolation exercise for lateral deltoids.",
    category: "SHOULDER",
  },
  {
    name: "Machine Lateral Raise",
    description: "Machine-based lateral deltoid isolation.",
    category: "SHOULDER",
  },
  {
    name: "Barbell Upright Row",
    description: "Barbell upright row targeting deltoids and upper traps.",
    category: "SHOULDER",
  },
  {
    name: "Dumbbell Upright Row",
    description: "Dumbbell upright row targeting shoulders and traps.",
    category: "SHOULDER",
  },
  {
    name: "Cable Upright Row",
    description: "Cable upright row for shoulders and upper traps.",
    category: "SHOULDER",
  },
  {
    name: "Dumbbell Rear Delt Fly",
    description: "Bent-over dumbbell fly targeting rear deltoids.",
    category: "SHOULDER",
  },
  {
    name: "Incline Bench Rear Delt Row",
    description:
      "Chest-supported incline dumbbell row targeting rear deltoids.",
    category: "SHOULDER",
  },
  {
    name: "Cable Rear Delt Fly",
    description: "Cable fly targeting posterior deltoids.",
    category: "SHOULDER",
  },
  {
    name: "Reverse Pec Deck",
    description: "Machine-based rear deltoid fly.",
    category: "SHOULDER",
  },
  {
    name: "Face Pull",
    description: "Cable pulling exercise for rear delts and upper back.",
    category: "SHOULDER",
  },

  {
    name: "Smith Machine Shoulder Press",
    description: "Seated overhead press using a guided bar path.",
    category: "SHOULDER",
  },
  {
    name: "Single-Arm Dumbbell Shoulder Press",
    description: "One-sided overhead press requiring trunk stability.",
    category: "SHOULDER",
  },
  {
    name: "Single-Arm Kettlebell Press",
    description: "Single-arm press from the kettlebell rack position.",
    category: "SHOULDER",
  },
  {
    name: "Resistance Band Shoulder Press",
    description: "Overhead press against an elastic band anchored underfoot.",
    category: "SHOULDER",
  },
  {
    name: "Dumbbell Front Raise",
    description: "A forward raise with independent weights.",
    category: "SHOULDER",
  },
  {
    name: "Barbell Front Raise",
    description: "A two-handed front raise with a straight bar.",
    category: "SHOULDER",
  },
  {
    name: "Plate Front Raise",
    description: "A two-handed raise using a single plate.",
    category: "SHOULDER",
  },
  {
    name: "Single-Arm Cable Front Raise",
    description: "A forward raise against a low pulley behind the body.",
    category: "SHOULDER",
  },
  {
    name: "Seated Dumbbell Lateral Raise",
    description: "Seated lateral raise with less opportunity for leg drive.",
    category: "SHOULDER",
  },
  {
    name: "Resistance Band Lateral Raise",
    description: "A side raise with elastic resistance under the feet.",
    category: "SHOULDER",
  },
  {
    name: "Dumbbell Scaption",
    description: "A thumbs-up raise in the plane of the shoulder blades.",
    category: "SHOULDER",
  },
  {
    name: "EZ-Bar Upright Row",
    description: "An upright pull using the angled grips of an EZ bar.",
    category: "SHOULDER",
  },
  {
    name: "Incline Dumbbell Rear Delt Fly",
    description: "A chest-supported reverse fly on an incline.",
    category: "SHOULDER",
  },
  {
    name: "Resistance Band Pull-Apart",
    description: "A horizontal pull using a band held between both hands.",
    category: "SHOULDER",
  },
  {
    name: "Resistance Band Face Pull",
    description: "An anchored band pull toward the face with elbows wide.",
    category: "SHOULDER",
  },
  {
    name: "Incline Dumbbell Y Raise",
    description: "A chest-supported Y raise for shoulder blade control.",
    category: "SHOULDER",
  },
  {
    name: "Side-Lying Dumbbell External Rotation",
    description: "Side-lying rotator cuff work against gravity.",
    category: "SHOULDER",
  },
  {
    name: "Cable External Rotation",
    description: "Outward shoulder rotation against a side pulley.",
    category: "SHOULDER",
  },
  {
    name: "Cable Internal Rotation",
    description: "Inward shoulder rotation against a side pulley.",
    category: "SHOULDER",
  },
  {
    name: "Resistance Band External Rotation",
    description: "Bilateral outward rotation with a short band.",
    category: "SHOULDER",
  },
  {
    name: "Scapular Push-ups",
    description: "A straight-arm plank emphasizing shoulder blade movement.",
    category: "SHOULDER",
  },
  {
    name: "Forearm Wall Slide",
    description: "A supported upward slide for scapular control.",
    category: "SHOULDER",
  },
  {
    name: "Pike Push-ups",
    description: "A bodyweight overhead pressing progression with hips elevated.",
    category: "SHOULDER",
  },
  {
    name: "Single-Arm Overhead Dumbbell Carry",
    description: "A one-sided overhead carry for shoulder and trunk stability.",
    category: "SHOULDER",
  },

  // ==========================================
  // BACK
  // ==========================================

  {
    name: "Conventional Deadlift",
    description: "Full-body floor pull emphasizing posterior chain and back.",
    category: "BACK",
    movementFocus: "DEADLIFT",
  },
  {
    name: "Sumo Deadlift",
    description: "Wide-stance deadlift emphasizing hips and legs.",
    category: "BACK",
    movementFocus: "DEADLIFT",
  },
  {
    name: "Trap Bar Deadlift",
    description: "Deadlift performed using a hexagonal bar.",
    category: "BACK",
    movementFocus: "DEADLIFT",
  },
  {
    name: "Deficit Deadlift",
    description: "Deadlift performed while standing on an elevated platform.",
    category: "BACK",
    movementFocus: "DEADLIFT",
  },
  {
    name: "Barbell Bent-Over Row",
    description: "Overhand barbell row targeting lats and mid-back.",
    category: "BACK",
  },
  {
    name: "Underhand Barbell Row",
    description: "Supinated-grip barbell row targeting lats and back.",
    category: "BACK",
  },
  {
    name: "Overhand Dumbbell Row",
    description: "Pronated-grip dumbbell row for back development.",
    category: "BACK",
  },
  {
    name: "Underhand Dumbbell Row",
    description: "Supinated-grip dumbbell row targeting the back.",
    category: "BACK",
  },
  {
    name: "Single-Arm Dumbbell Row",
    description: "Unilateral dumbbell row targeting the lats.",
    category: "BACK",
  },
  {
    name: "Chest-Supported Dumbbell Row",
    description: "Incline bench-supported dumbbell row.",
    category: "BACK",
  },
  {
    name: "Seated Cable Row",
    description: "Horizontal cable row targeting the mid-back.",
    category: "BACK",
  },
  {
    name: "Close-Grip Seated Cable Row",
    description: "Close-grip cable row emphasizing the lats.",
    category: "BACK",
  },
  {
    name: "Wide-Grip Seated Cable Row",
    description: "Wide-grip cable row targeting upper and mid-back.",
    category: "BACK",
  },
  {
    name: "Machine Row",
    description: "Machine-based horizontal pulling exercise.",
    category: "BACK",
  },
  {
    name: "Lat Pulldown - Overhand Grip",
    description: "Pronated-grip vertical pull targeting the lats.",
    category: "BACK",
  },
  {
    name: "Lat Pulldown - Underhand Grip",
    description: "Supinated-grip vertical pull targeting lats and biceps.",
    category: "BACK",
  },
  {
    name: "Close-Grip Lat Pulldown",
    description: "Close-grip vertical cable pull.",
    category: "BACK",
  },
  {
    name: "Neutral-Grip Lat Pulldown",
    description: "Neutral-grip vertical pull targeting the lats.",
    category: "BACK",
  },
  {
    name: "Pull-ups",
    description: "Overhand bodyweight vertical pulling exercise.",
    category: "BACK",
  },
  {
    name: "Weighted Pull-ups",
    description: "Weighted overhand pull-ups for back strength.",
    category: "BACK",
  },
  {
    name: "Chin-ups",
    description: "Underhand bodyweight vertical pull.",
    category: "BACK",
  },
  {
    name: "Wide-Grip Pull-ups",
    description: "Wide-grip overhand pull-ups.",
    category: "BACK",
  },
  {
    name: "Commando Pull-ups",
    description: "Side-facing pull-up variation using a neutral grip.",
    category: "BACK",
  },
  {
    name: "Australian Pull-ups",
    description: "Inverted bodyweight row using a horizontal bar.",
    category: "BACK",
  },
  {
    name: "Straight-Arm Pulldown",
    description: "Cable isolation exercise targeting the lats.",
    category: "BACK",
  },
  {
    name: "Barbell Shrugs",
    description: "Barbell shoulder elevation for trapezius development.",
    category: "BACK",
  },
  {
    name: "Dumbbell Shrugs",
    description: "Dumbbell shoulder elevation targeting upper traps.",
    category: "BACK",
  },
  {
    name: "Cable Shrugs",
    description: "Cable-based trapezius exercise.",
    category: "BACK",
  },
  {
    name: "Dead Hang",
    description: "Isometric hanging exercise for grip and shoulder endurance.",
    category: "BACK",
  },

  {
    name: "Pendlay Row",
    description: "A barbell row that starts from a dead stop on the floor each repetition.",
    category: "BACK",
  },
  {
    name: "Smith Machine Bent-Over Row",
    description: "A bent-over row on fixed rails.",
    category: "BACK",
  },
  {
    name: "Landmine T-Bar Row",
    description: "A close-grip row straddling an anchored bar.",
    category: "BACK",
  },
  {
    name: "Chest-Supported T-Bar Row",
    description: "A lever row with chest support to reduce torso movement.",
    category: "BACK",
  },
  {
    name: "Single-Arm Seated Cable Row",
    description: "A one-sided horizontal cable pull with a stable torso.",
    category: "BACK",
  },
  {
    name: "Single-Arm Machine Row",
    description: "A unilateral row using an independently moving machine arm.",
    category: "BACK",
  },
  {
    name: "Plate-Loaded High Row",
    description: "A diagonal pull from high handles on a plate-loaded machine.",
    category: "BACK",
  },
  {
    name: "Resistance Band Seated Row",
    description: "A seated horizontal pull with elastic resistance.",
    category: "BACK",
  },
  {
    name: "Single-Arm Kettlebell Row",
    description: "A staggered-stance row with a kettlebell in one hand.",
    category: "BACK",
  },
  {
    name: "Renegade Row",
    description: "An alternating row from a high plank that resists trunk rotation.",
    category: "BACK",
  },
  {
    name: "Ring Rows",
    description: "A bodyweight row with freely rotating rings and adjustable leverage.",
    category: "BACK",
  },
  {
    name: "Meadows Row",
    description: "A one-arm landmine row performed across the loaded end of the bar.",
    category: "BACK",
  },
  {
    name: "Neutral-Grip Pull-ups",
    description: "A vertical pull using parallel handles with palms facing each other.",
    category: "BACK",
  },
  {
    name: "Assisted Pull-ups",
    description: "A counterweighted pull-up with adjustable assistance.",
    category: "BACK",
  },
  {
    name: "Resistance Band Pull-ups",
    description: "A band-assisted pull-up with more help near the bottom.",
    category: "BACK",
  },
  {
    name: "Scapular Pull-ups",
    description: "A short shoulder-blade pull performed with straight arms.",
    category: "BACK",
  },
  {
    name: "Half-Kneeling Single-Arm Lat Pulldown",
    description: "A one-arm vertical pull from a half-kneeling stance.",
    category: "BACK",
  },
  {
    name: "Resistance Band Lat Pulldown",
    description: "A kneeling pulldown against an overhead band.",
    category: "BACK",
  },
  {
    name: "Dumbbell Pullover",
    description: "A lying shoulder extension through an overhead arc.",
    category: "BACK",
  },
  {
    name: "Machine Pullover",
    description: "A machine pullover that loads the upper arms through shoulder extension.",
    category: "BACK",
  },
  {
    name: "Trap Bar Shrugs",
    description: "A standing shrug with a centered load and neutral grip.",
    category: "BACK",
  },
  {
    name: "Incline Dumbbell Shrugs",
    description: "A chest-supported shrug emphasizing shoulder blade retraction.",
    category: "BACK",
  },
  {
    name: "45-Degree Back Extension",
    description: "A hip hinge on an angled bench with the spine held steady.",
    category: "BACK",
  },
  {
    name: "Barbell Rack Pull",
    description: "A partial barbell pull from rack safeties near knee height.",
    category: "BACK",
  },

  // ==========================================
  // BICEPS AND TRICEPS
  // ==========================================

  {
    name: "Barbell Bicep Curl",
    description: "Standing barbell curl targeting the biceps.",
    category: "BICEPS",
  },
  {
    name: "Dumbbell Bicep Curl",
    description: "Dumbbell curl for biceps development.",
    category: "BICEPS",
  },
  {
    name: "Hammer Curl",
    description:
      "Neutral-grip dumbbell curl targeting brachialis and forearms.",
    category: "BICEPS",
  },
  {
    name: "Incline Dumbbell Curl",
    description: "Incline bench dumbbell curl emphasizing the biceps.",
    category: "BICEPS",
  },
  {
    name: "Preacher Curl",
    description: "Supported curl targeting the biceps.",
    category: "BICEPS",
  },
  {
    name: "EZ Bar Curl",
    description: "EZ-bar curl for biceps development.",
    category: "BICEPS",
  },
  {
    name: "Cable Bicep Curl",
    description: "Cable curl providing continuous biceps tension.",
    category: "BICEPS",
  },
  {
    name: "Concentration Curl",
    description: "Single-arm supported dumbbell biceps curl.",
    category: "BICEPS",
  },
  {
    name: "Alternating Dumbbell Curl",
    description: "A standing curl that alternates arms between repetitions.",
    category: "BICEPS",
  },
  {
    name: "Seated Dumbbell Curl",
    description: "A two-arm curl seated upright to limit body swing.",
    category: "BICEPS",
  },
  {
    name: "Cross-Body Hammer Curl",
    description: "A neutral-grip curl across the front of the torso.",
    category: "BICEPS",
  },
  {
    name: "Incline Hammer Curl",
    description: "A neutral-grip curl with the back supported on an incline.",
    category: "BICEPS",
  },
  {
    name: "Dumbbell Preacher Curl",
    description: "A one-arm curl with the upper arm resting on a sloped pad.",
    category: "BICEPS",
  },
  {
    name: "Machine Preacher Curl",
    description: "A supported curl using a machine lever and weight stack.",
    category: "BICEPS",
  },
  {
    name: "Cable Preacher Curl",
    description: "A preacher curl resisted by a low cable.",
    category: "BICEPS",
  },
  {
    name: "Barbell Preacher Curl",
    description: "A supported two-arm curl using a straight bar.",
    category: "BICEPS",
  },
  {
    name: "Dumbbell Spider Curl",
    description: "A chest-supported curl with the arms hanging below the shoulders.",
    category: "BICEPS",
  },
  {
    name: "EZ-Bar Spider Curl",
    description: "A prone incline curl with the angled grips of an EZ bar.",
    category: "BICEPS",
  },
  {
    name: "Barbell Drag Curl",
    description: "A close-to-body curl with the elbows moving behind the torso.",
    category: "BICEPS",
  },
  {
    name: "Barbell Wall Curl",
    description: "A strict standing curl using a wall to limit torso momentum.",
    category: "BICEPS",
  },
  {
    name: "Single-Arm Cable Curl",
    description: "A one-arm curl facing a low cable pulley.",
    category: "BICEPS",
  },
  {
    name: "Bayesian Cable Curl",
    description: "A single-arm cable curl with the pulley behind the body.",
    category: "BICEPS",
  },
  {
    name: "High Cable Curl",
    description: "A two-arm curl with the upper arms held out to the sides.",
    category: "BICEPS",
  },
  {
    name: "Rope Hammer Curl",
    description: "A neutral-grip cable curl using a rope on a low pulley.",
    category: "BICEPS",
  },
  {
    name: "Resistance Band Biceps Curl",
    description: "A standing palms-up curl against elastic resistance.",
    category: "BICEPS",
  },
  {
    name: "Resistance Band Hammer Curl",
    description: "A band curl with the hands held in a neutral grip.",
    category: "BICEPS",
  },
  {
    name: "Kettlebell Biceps Curl",
    description: "A two-handed curl holding the sides of one kettlebell handle.",
    category: "BICEPS",
  },
  {
    name: "Ring Biceps Curl",
    description: "A bodyweight curl with adjustable leverage on suspended rings.",
    category: "BICEPS",
  },
  {
    name: "Barbell Skull Crusher",
    description: "Lying barbell triceps extension.",
    category: "TRICEPS",
  },
  {
    name: "Dumbbell Skull Crusher",
    description: "Lying dumbbell triceps extension.",
    category: "TRICEPS",
  },
  {
    name: "Overhead Dumbbell Triceps Extension",
    description: "Overhead dumbbell extension targeting the triceps.",
    category: "TRICEPS",
  },
  {
    name: "Single-Arm Dumbbell Triceps Extension",
    description: "Unilateral overhead dumbbell triceps extension.",
    category: "TRICEPS",
  },
  {
    name: "Overhead Barbell Triceps Extension",
    description: "Overhead barbell extension for triceps.",
    category: "TRICEPS",
  },
  {
    name: "Overhead Cable Triceps Extension",
    description:
      "Cable overhead extension emphasizing the long head of the triceps.",
    category: "TRICEPS",
  },
  {
    name: "Rope Triceps Pushdown",
    description: "Rope cable pushdown targeting the triceps.",
    category: "TRICEPS",
  },
  {
    name: "Straight Bar Triceps Pushdown",
    description: "Straight-bar cable pushdown for triceps.",
    category: "TRICEPS",
  },
  {
    name: "Reverse-Grip Triceps Pushdown",
    description: "Underhand cable pushdown targeting the triceps.",
    category: "TRICEPS",
  },
  {
    name: "Bench Dips",
    description: "Bodyweight triceps-focused dips using a bench.",
    category: "TRICEPS",
  },

  {
    name: "Close-Grip Bench Press",
    description: "A shoulder-width barbell press that emphasizes elbow extension.",
    category: "TRICEPS",
  },
  {
    name: "Smith Machine Close-Grip Bench Press",
    description: "A close-grip flat press on guided rails.",
    category: "TRICEPS",
  },
  {
    name: "Close-Grip Barbell Floor Press",
    description: "A shortened close-grip press with the floor limiting elbow travel.",
    category: "TRICEPS",
  },
  {
    name: "Close-Grip Dumbbell Bench Press",
    description: "A narrow neutral-grip press with the dumbbells moving independently.",
    category: "TRICEPS",
  },
  {
    name: "EZ-Bar Skull Crusher",
    description: "A lying elbow extension with an angled bar grip.",
    category: "TRICEPS",
  },
  {
    name: "Incline Dumbbell Skull Crusher",
    description: "A lying dumbbell extension on a raised backrest.",
    category: "TRICEPS",
  },
  {
    name: "Lying Cable Triceps Extension",
    description: "A lying extension against a low pulley behind the head.",
    category: "TRICEPS",
  },
  {
    name: "Single-Arm Dumbbell Skull Crusher",
    description: "A lying extension with one dumbbell and a free hand for support.",
    category: "TRICEPS",
  },
  {
    name: "Dumbbell Triceps Kickback",
    description: "A supported one-arm extension with the upper arm alongside the torso.",
    category: "TRICEPS",
  },
  {
    name: "Cable Triceps Kickback",
    description: "A hinged kickback against a low pulley.",
    category: "TRICEPS",
  },
  {
    name: "Single-Arm Cable Triceps Pushdown",
    description: "A high-pulley pressdown using one arm at a time.",
    category: "TRICEPS",
  },
  {
    name: "V-Bar Triceps Pushdown",
    description: "A pressdown with a rigid angled attachment.",
    category: "TRICEPS",
  },
  {
    name: "EZ-Bar Overhead Triceps Extension",
    description: "A seated overhead elbow extension using an angled bar.",
    category: "TRICEPS",
  },
  {
    name: "Single-Arm Overhead Cable Triceps Extension",
    description: "A single-arm overhead extension with the cable behind the body.",
    category: "TRICEPS",
  },
  {
    name: "Resistance Band Triceps Pushdown",
    description: "A standing pressdown against a high anchored band.",
    category: "TRICEPS",
  },
  {
    name: "Resistance Band Overhead Triceps Extension",
    description: "A two-arm overhead extension against a band secured underfoot.",
    category: "TRICEPS",
  },
  {
    name: "Parallel Bar Triceps Dips",
    description: "A dip with an upright torso and elbows tracking back to emphasize the triceps.",
    category: "TRICEPS",
  },
  {
    name: "Seated Dip Machine",
    description: "A seated dip pressing machine levers down against resistance.",
    category: "TRICEPS",
  },
  {
    name: "Machine Triceps Extension",
    description: "A seated elbow extension with the upper arms supported on a pad.",
    category: "TRICEPS",
  },
  {
    name: "Bodyweight Triceps Extension",
    description: "An inclined bodyweight elbow extension against a fixed bar.",
    category: "TRICEPS",
  },

  // ==========================================
  // LEGS
  // ==========================================

  {
    name: "Barbell Back Squat",
    description:
      "Barbell squat targeting quadriceps, glutes, and trunk stability.",
    category: "LEG",
    movementFocus: "BACK_SQUAT",
  },
  {
    name: "Barbell Front Squat",
    description: "Front-rack squat emphasizing quadriceps and upright posture.",
    category: "LEG",
  },
  {
    name: "Box Squat",
    description: "Squat performed by sitting back onto a box.",
    category: "LEG",
    movementFocus: "BACK_SQUAT",
  },
  {
    name: "Goblet Squat",
    description: "Dumbbell or kettlebell front-loaded squat.",
    category: "LEG",
  },
  {
    name: "Dumbbell Squat",
    description: "Squat performed while holding dumbbells.",
    category: "LEG",
  },
  {
    name: "Hack Squat",
    description: "Machine-based squat targeting quadriceps.",
    category: "LEG",
  },
  {
    name: "Smith Machine Squat",
    description: "Squat performed using a guided Smith machine.",
    category: "LEG",
  },
  {
    name: "Bulgarian Split Squat",
    description: "Single-leg squat with the rear foot elevated.",
    category: "LEG",
  },
  {
    name: "Walking Lunges",
    description: "Alternating forward lunges while walking.",
    category: "LEG",
  },
  {
    name: "Reverse Lunges",
    description: "Backward stepping lunge targeting legs and glutes.",
    category: "LEG",
  },
  {
    name: "Forward Lunges",
    description: "Forward stepping unilateral leg exercise.",
    category: "LEG",
  },
  {
    name: "Jump Squats",
    description: "Explosive squat variation with a vertical jump.",
    category: "LEG",
  },
  {
    name: "Pistol Squats",
    description: "Single-leg bodyweight squat.",
    category: "LEG",
  },
  {
    name: "Hindu Squats (Baithak)",
    description: "Traditional Indian bodyweight squat variation.",
    category: "LEG",
  },
  {
    name: "Bodyweight Squats",
    description: "Unweighted squat for lower-body strength and endurance.",
    category: "LEG",
  },
  {
    name: "Leg Press",
    description: "Machine-based compound leg pressing exercise.",
    category: "LEG",
  },
  {
    name: "Leg Extension",
    description: "Machine isolation exercise for quadriceps.",
    category: "LEG",
  },
  {
    name: "Seated Leg Curl",
    description: "Seated machine hamstring curl.",
    category: "LEG",
  },
  {
    name: "Lying Leg Curl",
    description: "Prone machine hamstring curl.",
    category: "LEG",
  },
  {
    name: "Standing Leg Curl",
    description: "Single-leg standing hamstring curl.",
    category: "LEG",
  },
  {
    name: "Romanian Deadlift",
    description: "Hip-hinge exercise emphasizing hamstrings and glutes.",
    category: "LEG",
    movementFocus: "DEADLIFT",
  },
  {
    name: "Hip Thrust",
    description: "Hip extension exercise targeting glutes.",
    category: "GLUTES",
  },
  {
    name: "Glute Bridge",
    description: "Floor-based hip extension for glutes.",
    category: "GLUTES",
  },
  {
    name: "Hip Abduction Machine",
    description: "Machine exercise targeting hip abductors.",
    category: "GLUTES",
  },
  {
    name: "Hip Adduction Machine",
    description: "Machine exercise targeting inner thigh muscles.",
    category: "LEG",
  },
  {
    name: "Standing Calf Raise",
    description: "Standing calf raise targeting gastrocnemius.",
    category: "LEG",
  },
  {
    name: "Seated Calf Raise",
    description: "Seated calf raise emphasizing soleus.",
    category: "LEG",
  },
  {
    name: "Leg Press Calf Raise",
    description: "Calf raise performed on a leg press machine.",
    category: "LEG",
  },
  {
    name: "Single-Leg Calf Raise",
    description: "Unilateral bodyweight calf raise.",
    category: "LEG",
  },
  {
    name: "Tibialis Raise",
    description: "Dorsiflexion exercise targeting the tibialis anterior.",
    category: "LEG",
  },

  {
    name: "Landmine Squat",
    description: "A front-loaded squat with one end of the bar anchored.",
    category: "LEG",
  },
  {
    name: "Zercher Squat",
    description: "A squat with the bar supported in the bends of the elbows.",
    category: "LEG",
  },
  {
    name: "Dumbbell Sumo Squat",
    description: "A wide squat with one dumbbell hanging between the legs.",
    category: "LEG",
  },
  {
    name: "Wall Sit",
    description: "A timed squat hold supported by a wall.",
    category: "LEG",
  },
  {
    name: "Dumbbell Split Squat",
    description: "A stationary split squat with weights at the sides.",
    category: "LEG",
  },
  {
    name: "Lateral Lunges",
    description: "A side step into a single-leg squat with the opposite leg extended.",
    category: "LEG",
  },
  {
    name: "Cossack Squats",
    description: "A deep side-to-side squat from a wide stance.",
    category: "LEG",
  },
  {
    name: "Dumbbell Step-ups",
    description: "A loaded step onto a stable raised surface.",
    category: "LEG",
  },
  {
    name: "Single-Leg Press",
    description: "A one-leg press with the pelvis supported.",
    category: "LEG",
  },
  {
    name: "Single-Leg Extension",
    description: "A seated knee extension using one leg at a time.",
    category: "LEG",
  },
  {
    name: "Single-Leg Seated Curl",
    description: "A single-leg knee curl with the thigh supported in a seated position.",
    category: "LEG",
  },
  {
    name: "Single-Leg Lying Curl",
    description: "A prone curl that loads one hamstring group at a time.",
    category: "LEG",
  },
  {
    name: "Dumbbell Romanian Deadlift",
    description: "A standing hip hinge with a weight in each hand.",
    category: "LEG",
  },
  {
    name: "Single-Leg Romanian Deadlift",
    description: "A balance-focused hinge with one leg moving behind you.",
    category: "LEG",
  },
  {
    name: "Barbell Good Morning",
    description: "A hip hinge with the bar supported across the upper back.",
    category: "LEG",
  },
  {
    name: "Kettlebell Deadlift",
    description: "A floor pull with a single kettlebell between the feet.",
    category: "LEG",
  },
  {
    name: "Nordic Hamstring Curl",
    description: "A kneeling hamstring exercise emphasizing a controlled forward descent.",
    category: "LEG",
  },
  {
    name: "Stability Ball Leg Curl",
    description: "A bridge with a rolling heel curl on a ball.",
    category: "LEG",
  },
  {
    name: "Sliding Leg Curl",
    description: "A floor-based hamstring curl using sliding discs.",
    category: "LEG",
  },
  {
    name: "Cable Pull-Through",
    description: "A hip hinge resisted by a low cable behind the body.",
    category: "GLUTES",
  },
  {
    name: "Dumbbell Hip Thrust",
    description: "A bench-supported hip thrust with a single dumbbell.",
    category: "GLUTES",
  },
  {
    name: "Single-Leg Hip Thrust",
    description: "A one-leg hip thrust with the upper back elevated.",
    category: "GLUTES",
  },
  {
    name: "Single-Leg Glute Bridge",
    description: "A floor bridge supported by one foot.",
    category: "GLUTES",
  },
  {
    name: "Cable Glute Kickback",
    description: "Standing hip extension against a low cable.",
    category: "GLUTES",
  },
  {
    name: "Standing Cable Hip Abduction",
    description: "Outward hip movement against a low cable.",
    category: "GLUTES",
  },
  {
    name: "Standing Cable Hip Adduction",
    description: "Inward hip movement against a low cable.",
    category: "LEG",
  },
  {
    name: "Lateral Band Walk",
    description: "Lateral steps against a loop band in a shallow squat.",
    category: "GLUTES",
  },
  {
    name: "Banded Clamshell",
    description: "Side-lying outward hip rotation with the feet together.",
    category: "GLUTES",
  },
  {
    name: "Standing Cable Hip Flexion",
    description: "A standing knee lift against a low cable.",
    category: "LEG",
  },
  {
    name: "Banded Hip Flexor March",
    description: "Alternating knee lifts against a loop around the feet.",
    category: "LEG",
  },
  {
    name: "Smith Machine Calf Raise",
    description: "A guided calf raise with the bar resting on the upper back.",
    category: "LEG",
  },
  {
    name: "Dumbbell Seated Calf Raise",
    description: "A bent-knee calf raise with dumbbells resting on the thighs.",
    category: "LEG",
  },

  // ==========================================
  // OLYMPIC WEIGHTLIFTING
  // ==========================================

  {
    name: "Snatch",
    description:
      "Olympic lift moving the bar from floor to overhead in one motion.",
    category: "OTHER",
    movementFocus: "SNATCH",
  },
  {
    name: "Power Snatch",
    description: "Explosive snatch caught above a deep squat position.",
    category: "OTHER",
    movementFocus: "SNATCH",
  },
  {
    name: "Hang Snatch",
    description: "Snatch variation initiated from the hang position.",
    category: "OTHER",
    movementFocus: "SNATCH",
  },
  {
    name: "Clean and Jerk",
    description: "Olympic lift combining a clean and overhead jerk.",
    category: "OTHER",
    movementFocus: "CLEAN_AND_JERK",
  },
  {
    name: "Power Clean",
    description: "Explosive barbell clean caught in a partial squat.",
    category: "OTHER",
    movementFocus: "CLEAN_AND_JERK",
  },
  {
    name: "Hang Clean",
    description: "Clean variation initiated from above the knees.",
    category: "OTHER",
    movementFocus: "CLEAN_AND_JERK",
  },
  {
    name: "Push Jerk",
    description: "Overhead barbell jerk using leg drive.",
    category: "OTHER",
    movementFocus: "CLEAN_AND_JERK",
  },
  {
    name: "Single-Arm Dumbbell Clean and Jerk",
    description: "Unilateral dumbbell clean followed by an overhead jerk.",
    category: "OTHER",
    movementFocus: "CLEAN_AND_JERK",
  },
  {
    name: "Alternating Dumbbell Clean and Jerk",
    description: "Alternating dumbbell clean and jerk between arms.",
    category: "OTHER",
    movementFocus: "CLEAN_AND_JERK",
  },
  {
    name: "Clean Pull",
    description: "Explosive pulling movement used to develop clean strength.",
    category: "BACK",
    movementFocus: "CLEAN_AND_JERK",
  },

  // ==========================================
  // ABS AND CORE
  // ==========================================

  {
    name: "Crunches",
    description: "Floor-based abdominal flexion exercise.",
    category: "ABS",
  },
  {
    name: "Cable Crunch",
    description: "Weighted abdominal crunch using a cable machine.",
    category: "ABS",
  },
  {
    name: "Hanging Leg Raise",
    description: "Hanging core exercise raising straight legs.",
    category: "ABS",
  },
  {
    name: "Hanging Knee Raises",
    description: "Hanging abdominal exercise raising bent knees.",
    category: "ABS",
  },
  {
    name: "Lying Leg Raises",
    description: "Floor-based straight-leg abdominal exercise.",
    category: "ABS",
  },
  {
    name: "Reverse Crunch",
    description: "Reverse abdominal curl emphasizing pelvic movement.",
    category: "ABS",
  },
  {
    name: "Plank",
    description: "Isometric core stabilization exercise.",
    category: "ABS",
  },
  {
    name: "Side Plank",
    description: "Lateral core stabilization exercise.",
    category: "ABS",
  },
  {
    name: "L-Sit",
    description: "Isometric bodyweight hold with legs extended.",
    category: "ABS",
  },
  {
    name: "V-Ups",
    description: "Dynamic abdominal exercise bringing hands and feet together.",
    category: "ABS",
  },
  {
    name: "Russian Twists",
    description: "Rotational abdominal exercise.",
    category: "ABS",
  },
  {
    name: "Pallof Press",
    description:
      "Anti-rotation core exercise using a cable or resistance band.",
    category: "ABS",
  },
  {
    name: "Cable Woodchops",
    description: "Rotational cable exercise targeting the obliques.",
    category: "ABS",
  },
  {
    name: "Landmine Rotation",
    description: "Rotational barbell movement targeting the core and trunk.",
    category: "ABS",
  },
  {
    name: "Medicine Ball Rotational Throw",
    description: "Explosive rotational medicine ball throw.",
    category: "ABS",
  },
  {
    name: "Superman Hold",
    description: "Prone isometric hold targeting posterior trunk muscles.",
    category: "ABS",
  },
  {
    name: "Turkish Get-Up",
    description: "Full-body movement transitioning from the floor to standing.",
    category: "ABS",
  },

  {
    name: "Sit-Up",
    description: "A bent-knee floor sit-up through a full seated range.",
    category: "ABS",
  },
  {
    name: "Bicycle Crunch",
    description: "An alternating cross-body crunch with a cycling leg action.",
    category: "ABS",
  },
  {
    name: "Heel Taps",
    description: "A short side-to-side reach toward alternating heels.",
    category: "ABS",
  },
  {
    name: "Toe Touch Crunch",
    description: "A short upward crunch with the legs held vertically.",
    category: "ABS",
  },
  {
    name: "Dead Bug",
    description: "A supine brace against alternating arm and leg extension.",
    category: "ABS",
  },
  {
    name: "Bird Dog",
    description: "An opposite arm and leg reach from hands and knees.",
    category: "ABS",
  },
  {
    name: "Hollow Body Hold",
    description: "A supine hold with the shoulders and legs hovering.",
    category: "ABS",
  },
  {
    name: "Plank Shoulder Taps",
    description: "A high plank that resists twisting while one hand moves.",
    category: "ABS",
  },
  {
    name: "Ab Wheel Rollout",
    description: "A kneeling rollout that challenges control of lower back extension.",
    category: "ABS",
  },
  {
    name: "Stability Ball Rollout",
    description: "A kneeling rollout supported on a large exercise ball.",
    category: "ABS",
  },
  {
    name: "Stability Ball Knee Tuck",
    description: "A plank with both shins rolling forward on a ball.",
    category: "ABS",
  },
  {
    name: "Decline Sit-Up",
    description: "A sit-up performed with the feet above the hips.",
    category: "ABS",
  },
  {
    name: "Machine Abdominal Crunch",
    description: "A seated crunch against a padded machine lever.",
    category: "ABS",
  },
  {
    name: "Dumbbell Side Bend",
    description: "A single dumbbell loads lateral trunk flexion.",
    category: "ABS",
  },
  {
    name: "Captain Chair Knee Raise",
    description: "A supported knee raise using a padded vertical station.",
    category: "ABS",
  },
  {
    name: "Cable Low-to-High Woodchop",
    description: "A diagonal cable lift from a low anchor toward the opposite shoulder.",
    category: "ABS",
  },

  // ==========================================
  // FOREARMS AND GRIP
  // ==========================================

  {
    name: "Farmer's Walk",
    description: "Loaded carry developing grip, traps, and core strength.",
    category: "FOREARMS",
  },
  {
    name: "Wrist Curl",
    description: "Wrist flexion exercise targeting forearm flexors.",
    category: "FOREARMS",
  },
  {
    name: "Reverse Wrist Curl",
    description: "Wrist extension exercise targeting forearm extensors.",
    category: "FOREARMS",
  },
  {
    name: "Reverse Barbell Curl",
    description: "Pronated-grip curl targeting forearms and brachialis.",
    category: "FOREARMS",
  },
  {
    name: "Plate Pinch Hold",
    description:
      "Grip exercise holding weight plates between fingers and thumb.",
    category: "FOREARMS",
  },
  {
    name: "Wrist Roller",
    description: "Forearm endurance exercise using a weighted wrist roller.",
    category: "FOREARMS",
  },

  {
    name: "Dumbbell Wrist Curl",
    description: "A supported palm-up curl that trains one wrist at a time.",
    category: "FOREARMS",
  },
  {
    name: "Reverse Dumbbell Wrist Curl",
    description: "A palm-down dumbbell lift that isolates wrist extension.",
    category: "FOREARMS",
  },
  {
    name: "Cable Wrist Curl",
    description: "A seated underhand wrist curl against a low cable.",
    category: "FOREARMS",
  },
  {
    name: "Reverse Cable Wrist Curl",
    description: "An overhand cable lift driven by wrist extension.",
    category: "FOREARMS",
  },
  {
    name: "Reverse EZ Bar Curl",
    description: "A reverse curl using the angled sections of an EZ bar.",
    category: "FOREARMS",
  },
  {
    name: "Reverse Dumbbell Curl",
    description: "An overhand elbow curl with independently loaded arms.",
    category: "FOREARMS",
  },
  {
    name: "Reverse Cable Curl",
    description: "An overhand elbow curl against a low pulley.",
    category: "FOREARMS",
  },
  {
    name: "Behind-the-Back Barbell Wrist Curl",
    description: "A standing wrist curl with the bar held behind the thighs.",
    category: "FOREARMS",
  },
  {
    name: "Hand Gripper Squeeze",
    description: "A spring-loaded squeeze for closing grip strength.",
    category: "FOREARMS",
  },
  {
    name: "Banded Finger Extension",
    description: "An elastic loop resists opening the hand.",
    category: "FOREARMS",
  },
  {
    name: "Suitcase Carry",
    description: "A one-sided loaded walk that challenges grip and trunk stability.",
    category: "FOREARMS",
  },
  {
    name: "Trap Bar Carry",
    description: "A loaded walk with the lifter inside a hexagonal bar.",
    category: "FOREARMS",
  },

  // ==========================================
  // CARDIO AND CONDITIONING
  // ==========================================

  {
    name: "Treadmill Run",
    description: "Indoor running session for endurance or speed.",
    category: "CARDIO",
  },
  {
    name: "Outdoor Running",
    description: "Outdoor running for cardiovascular endurance.",
    category: "CARDIO",
  },
  {
    name: "Sprint Intervals",
    description: "Repeated high-intensity running efforts.",
    category: "CARDIO",
  },
  {
    name: "Cycling",
    description: "Stationary or outdoor cycling for cardiovascular fitness.",
    category: "CARDIO",
  },
  {
    name: "Swimming",
    description: "Swimming session for cardiovascular endurance.",
    category: "CARDIO",
  },
  {
    name: "Walking",
    description: "Walking session for general cardiovascular activity.",
    category: "CARDIO",
  },
  {
    name: "Rowing Machine",
    description: "Full-body cardiovascular rowing exercise.",
    category: "CARDIO",
  },
  {
    name: "Jump Rope",
    description: "Skipping exercise for coordination and conditioning.",
    category: "CARDIO",
  },
  {
    name: "Battle Ropes",
    description: "High-intensity rope waves for conditioning.",
    category: "CARDIO",
  },
  {
    name: "Sled Push",
    description: "Loaded sled pushing for strength and conditioning.",
    category: "CARDIO",
  },
  {
    name: "Sled Pull",
    description: "Loaded sled pulling for strength and conditioning.",
    category: "CARDIO",
  },
  {
    name: "Burpees",
    description:
      "Full-body conditioning exercise combining squat, plank, and jump.",
    category: "CARDIO",
  },
  {
    name: "Box Jumps",
    description: "Explosive vertical jump onto an elevated platform.",
    category: "CARDIO",
  },
  {
    name: "Broad Jumps",
    description: "Explosive horizontal jumping exercise.",
    category: "CARDIO",
  },
  {
    name: "Kettlebell Swings",
    description: "Explosive hip-hinge movement using a kettlebell.",
    category: "CARDIO",
  },
  {
    name: "Tire Flips",
    description: "Full-body tire flipping for strength and conditioning.",
    category: "CARDIO",
  },
  {
    name: "Medicine Ball Chest Pass",
    description: "Explosive forward medicine ball throw.",
    category: "CARDIO",
  },
  {
    name: "Sandbag Shouldering",
    description: "Full-body lift moving a sandbag onto one shoulder.",
    category: "CARDIO",
  },
  {
    name: "Heavy Bag Punching",
    description: "Boxing conditioning using a heavy punching bag.",
    category: "CARDIO",
  },
  {
    name: "Shadow Boxing",
    description: "Boxing movement and striking practice without a partner.",
    category: "CARDIO",
  },
  {
    name: "Mountain Climbers",
    description: "Dynamic plank-based conditioning exercise.",
    category: "CARDIO",
  },
  {
    name: "Bear Crawls",
    description: "Quadrupedal crawling movement for full-body conditioning.",
    category: "CARDIO",
  },
  {
    name: "Crab Walks",
    description:
      "Reverse crawling movement for shoulder and core conditioning.",
    category: "CARDIO",
  },
  {
    name: "Sprawls",
    description:
      "Explosive ground-transition movement used in combat conditioning.",
    category: "CARDIO",
  },

  // ==========================================
  // FLEXIBILITY AND MOBILITY
  // ==========================================

  {
    name: "Mobility Flow",
    description: "Full-body joint mobility routine.",
    category: "FLEXIBILITY",
  },
  {
    name: "Dynamic Stretching",
    description: "Controlled movement through available joint ranges.",
    category: "FLEXIBILITY",
  },
  {
    name: "Static Stretching",
    description: "Holding stretches to improve flexibility.",
    category: "FLEXIBILITY",
  },
  {
    name: "Hip Mobility Drills",
    description: "Movements improving hip joint mobility.",
    category: "FLEXIBILITY",
  },
  {
    name: "Shoulder Mobility Drills",
    description: "Movements improving shoulder range of motion.",
    category: "FLEXIBILITY",
  },
  {
    name: "Thoracic Spine Rotations",
    description: "Rotational mobility exercise for the upper back.",
    category: "FLEXIBILITY",
  },
  {
    name: "Yoga Flow",
    description: "Sequence of yoga postures for mobility and flexibility.",
    category: "FLEXIBILITY",
  },
];

export const GLOBAL_EXERCISES = [...RAW_GLOBAL_EXERCISES, ...reviewedExercises.map(entry => entry.exercise)];
export const FREE_EXERCISE_DB_CATALOG = freeExerciseDbCatalog;

export const normalizeExerciseName = (name: string) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
const byName = new Map<string, SeedExercise>();
for (const exercise of GLOBAL_EXERCISES) {
  const key = normalizeExerciseName(exercise.name);
  if (!key || byName.has(key)) throw new Error(`Duplicate exercise: ${exercise.name}`);
  byName.set(key, exercise);
}
// Explicit equivalent names, including the names used by program templates.
// Do not infer a record from broad substrings such as "press" or "pull".
export const exerciseAliases: Record<string, string> = {
  "Indian Dand": "Hindu Push-ups (Dand)",
  "Dand": "Hindu Push-ups (Dand)",
  "Indian Push-ups": "Hindu Push-ups (Dand)",
  "Indian Baithak": "Hindu Squats (Baithak)",
  "Baithak": "Hindu Squats (Baithak)",
  "Indian Squats": "Hindu Squats (Baithak)",

  "Dumbbell Bench Press": "Flat Dumbbell Press",
  "Flat Dumbbell Bench Press": "Flat Dumbbell Press",
  "Incline Dumbbell Bench Press": "Incline Dumbbell Press",
  "Decline Dumbbell Bench Press": "Decline Dumbbell Press",
  "Machine Chest Press": "Flat Machine Chest Press",
  "Cable Crossover": "Cable Chest Fly",
  "Pec Deck": "Pec Deck Fly",
  "Dumbbell Fly": "Dumbbell Chest Fly",
  "Flat Dumbbell Fly": "Dumbbell Chest Fly",
  "Push-up": "Standard Push-ups",
  "Push-ups": "Standard Push-ups",
  "Hindu Push-ups": "Hindu Push-ups (Dand)",
  "Smith Bench Press": "Smith Machine Bench Press",
  "Smith Machine Incline Bench Press": "Incline Smith Machine Bench Press",
  "Smith Machine Decline Bench Press": "Decline Smith Machine Bench Press",
  "Dumbbell Hex Press": "Dumbbell Squeeze Press",
  "Hex Press": "Dumbbell Squeeze Press",
  "Ring Push-up": "Ring Push-ups",
  "Incline Push-up": "Incline Push-ups",
  "Decline Push-up": "Decline Push-ups",
  "Knee Push-up": "Knee Push-ups",
  "Chest Dip": "Chest Dips",
  "Ring Dip": "Ring Dips",
  "Cable Chest Press": "Standing Cable Chest Press",
  "Banded Push-ups": "Resistance Band Push-ups",
  "Assisted Dips": "Assisted Chest Dips",
  "Feet Elevated Push-ups": "Decline Push-ups",
  "Hands Elevated Push-ups": "Incline Push-ups",
  "Kneeling Push-ups": "Knee Push-ups",
  "Bench Press": "Barbell Bench Press",
  "Flat Barbell Bench Press": "Barbell Bench Press",
  "Overhead Press": "Barbell Military Press",
  "Barbell Overhead Press": "Barbell Military Press",
  "OHP": "Barbell Military Press",
  "Standing Barbell Shoulder Press": "Barbell Military Press",
  "Strict Press": "Barbell Military Press",
  "Seated Barbell Overhead Press": "Seated Barbell Shoulder Press",
  "Standing Dumbbell Shoulder Press": "Dumbbell Military Press",
  "Dumbbell Overhead Press": "Dumbbell Military Press",
  "Dumbbell Shoulder Press": "Dumbbell Military Press",
  "Seated Dumbbell Overhead Press": "Seated Dumbbell Shoulder Press",
  "Barbell Push Press": "Push Press",
  "Single-Arm Cable Lateral Raise": "Cable Lateral Raise",
  "Dumbbell Side Raise": "Dumbbell Lateral Raise",
  "Reverse Fly": "Dumbbell Rear Delt Fly",
  "Bent-Over Dumbbell Reverse Fly": "Dumbbell Rear Delt Fly",
  "Reverse Machine Fly": "Reverse Pec Deck",
  "Cable Face Pull": "Face Pull",
  "Cable Reverse Fly": "Cable Rear Delt Fly",
  "Smith Machine Overhead Press": "Smith Machine Shoulder Press",
  "Kettlebell Strict Press": "Single-Arm Kettlebell Press",
  "Band Overhead Press": "Resistance Band Shoulder Press",
  "Front Plate Raise": "Plate Front Raise",
  "Cable Front Raise": "Single-Arm Cable Front Raise",
  "Band Lateral Raise": "Resistance Band Lateral Raise",
  "Incline Reverse Fly": "Incline Dumbbell Rear Delt Fly",
  "Band Pull-Apart": "Resistance Band Pull-Apart",
  "Band Face Pull": "Resistance Band Face Pull",
  "Prone Incline Y Raise": "Incline Dumbbell Y Raise",
  "Side-Lying External Rotation": "Side-Lying Dumbbell External Rotation",
  "Band External Rotation": "Resistance Band External Rotation",
  "Scapular Push-up": "Scapular Push-ups",
  "Pike Push-up": "Pike Push-ups",
  "Overhead Dumbbell Carry": "Single-Arm Overhead Dumbbell Carry",
  "One-Arm Dumbbell Shoulder Press": "Single-Arm Dumbbell Shoulder Press",
  "Hex Bar Deadlift": "Trap Bar Deadlift",
  "Barbell Row": "Barbell Bent-Over Row",
  "Reverse-Grip Barbell Row": "Underhand Barbell Row",
  "One-Arm Dumbbell Row": "Single-Arm Dumbbell Row",
  "Incline Dumbbell Row": "Chest-Supported Dumbbell Row",
  "Low Cable Row": "Seated Cable Row",
  "V-Bar Cable Row": "Close-Grip Seated Cable Row",
  "Lat Pulldown": "Lat Pulldown - Overhand Grip",
  "Reverse-Grip Lat Pulldown": "Lat Pulldown - Underhand Grip",
  "V-Bar Lat Pulldown": "Close-Grip Lat Pulldown",
  "Pull-up": "Pull-ups",
  "Chin-up": "Chin-ups",
  "Inverted Row": "Australian Pull-ups",
  "Bodyweight Row": "Australian Pull-ups",
  "Cable Pullover": "Straight-Arm Pulldown",
  "Barbell Shrug": "Barbell Shrugs",
  "Dumbbell Shrug": "Dumbbell Shrugs",
  "Cable Shrug": "Cable Shrugs",
  "Weighted Pull-up": "Weighted Pull-ups",
  "Wide-Grip Pull-up": "Wide-Grip Pull-ups",
  "Commando Pull-up": "Commando Pull-ups",
  "Barbell Pendlay Row": "Pendlay Row",
  "Smith Machine Row": "Smith Machine Bent-Over Row",
  "T-Bar Row": "Landmine T-Bar Row",
  "Supported T-Bar Row": "Chest-Supported T-Bar Row",
  "One-Arm Seated Cable Row": "Single-Arm Seated Cable Row",
  "Unilateral Machine Row": "Single-Arm Machine Row",
  "High Row Machine": "Plate-Loaded High Row",
  "Seated Band Row": "Resistance Band Seated Row",
  "Kettlebell Row": "Single-Arm Kettlebell Row",
  "Dumbbell Plank Row": "Renegade Row",
  "Ring Row": "Ring Rows",
  "Inverted Ring Row": "Ring Rows",
  "Neutral-Grip Pull-up": "Neutral-Grip Pull-ups",
  "Machine Assisted Pull-up": "Assisted Pull-ups",
  "Band Assisted Pull-ups": "Resistance Band Pull-ups",
  "Banded Pull-up": "Resistance Band Pull-ups",
  "Scapular Pull-up": "Scapular Pull-ups",
  "Half Kneeling One Arm Pulldown": "Half-Kneeling Single-Arm Lat Pulldown",
  "Band Lat Pulldown": "Resistance Band Lat Pulldown",
  "Pullover Machine": "Machine Pullover",
  "Hex Bar Shrugs": "Trap Bar Shrugs",
  "Chest-Supported Dumbbell Shrug": "Incline Dumbbell Shrugs",
  "45 Degree Hyperextension": "45-Degree Back Extension",
  "Rack Pull": "Barbell Rack Pull",
  "Deadlift": "Conventional Deadlift",
  "Barbell Deadlift": "Conventional Deadlift",
  "Conventional Barbell Deadlift": "Conventional Deadlift",
  "Barbell Conventional Deadlift": "Conventional Deadlift",
  "Sumo Barbell Deadlift": "Sumo Deadlift",
  "Barbell Sumo Deadlift": "Sumo Deadlift",
  "Front Squat": "Barbell Front Squat",
  "Barbell Box Squat": "Box Squat",
  "Dumbbell Goblet Squat": "Goblet Squat",
  "Smith Squat": "Smith Machine Squat",
  "Rear Foot Elevated Split Squat": "Bulgarian Split Squat",
  "Walking Lunge": "Walking Lunges",
  "Reverse Lunge": "Reverse Lunges",
  "Forward Lunge": "Forward Lunges",
  "Squat Jump": "Jump Squats",
  "Pistol Squat": "Pistol Squats",
  "Air Squats": "Bodyweight Squats",
  "Bodyweight Squat": "Bodyweight Squats",
  "Hindu Squats": "Hindu Squats (Baithak)",
  "Leg Extensions": "Leg Extension",
  "Seated Hamstring Curl": "Seated Leg Curl",
  "Prone Leg Curl": "Lying Leg Curl",
  "Standing Hamstring Curl": "Standing Leg Curl",
  "RDL": "Romanian Deadlift",
  "Barbell Romanian Deadlift": "Romanian Deadlift",
  "Barbell Hip Thrust": "Hip Thrust",
  "Bodyweight Glute Bridge": "Glute Bridge",
  "Machine Hip Abduction": "Hip Abduction Machine",
  "Machine Hip Adduction": "Hip Adduction Machine",
  "Calf Press": "Leg Press Calf Raise",
  "Wall Tibialis Raise": "Tibialis Raise",
  "Barbell Zercher Squat": "Zercher Squat",
  "Sumo Dumbbell Squat": "Dumbbell Sumo Squat",
  "Wall Squat Hold": "Wall Sit",
  "Static Dumbbell Lunge": "Dumbbell Split Squat",
  "Side Lunge": "Lateral Lunges",
  "Lateral Lunge": "Lateral Lunges",
  "Cossack Squat": "Cossack Squats",
  "Dumbbell Step-up": "Dumbbell Step-ups",
  "Unilateral Leg Press": "Single-Leg Press",
  "Single-Leg Seated Leg Curl": "Single-Leg Seated Curl",
  "Single-Leg Lying Leg Curl": "Single-Leg Lying Curl",
  "Dumbbell RDL": "Dumbbell Romanian Deadlift",
  "Single-Leg RDL": "Single-Leg Romanian Deadlift",
  "Good Morning": "Barbell Good Morning",
  "KB Deadlift": "Kettlebell Deadlift",
  "Nordic Curl": "Nordic Hamstring Curl",
  "Swiss Ball Leg Curl": "Stability Ball Leg Curl",
  "Slider Hamstring Curl": "Sliding Leg Curl",
  "Rope Pull Through": "Cable Pull-Through",
  "One-Leg Hip Thrust": "Single-Leg Hip Thrust",
  "One-Leg Glute Bridge": "Single-Leg Glute Bridge",
  "Cable Hip Abduction": "Standing Cable Hip Abduction",
  "Cable Hip Adduction": "Standing Cable Hip Adduction",
  "Banded Side Steps": "Lateral Band Walk",
  "Resistance Band Clamshell": "Banded Clamshell",
  "Cable Hip Flexion": "Standing Cable Hip Flexion",
  "Resistance Band March": "Banded Hip Flexor March",
  "Smith Calf Raise": "Smith Machine Calf Raise",
  "Seated Dumbbell Calf Raise": "Dumbbell Seated Calf Raise",
  "Unilateral Leg Extension": "Single-Leg Extension",
  "Cable Hip Extension": "Cable Glute Kickback",
  "Squat": "Barbell Back Squat",
  "Back Squat": "Barbell Back Squat",
  "Barbell Squat": "Barbell Back Squat",
  "Barbell Snatch": "Snatch",
  "Barbell Clean and Jerk": "Clean and Jerk",
  "Clean Jerk": "Clean and Jerk",
  "Bent-Over Barbell Row": "Barbell Bent-Over Row",
  "Wide-Grip Lat Pulldown": "Lat Pulldown - Overhand Grip",
  "Barbell Biceps Curl": "Barbell Bicep Curl",
  "Barbell Curl": "Barbell Bicep Curl",
  "Standing Barbell Curl": "Barbell Bicep Curl",
  "Straight Bar Curl": "Barbell Bicep Curl",
  "Dumbbell Biceps Curl": "Dumbbell Bicep Curl",
  "Dumbbell Curl": "Dumbbell Bicep Curl",
  "Standing Dumbbell Curl": "Dumbbell Bicep Curl",
  "Dumbbell Hammer Curl": "Hammer Curl",
  "Neutral Grip Dumbbell Curl": "Hammer Curl",
  "Incline Dumbbell Biceps Curl": "Incline Dumbbell Curl",
  "Incline Curl": "Incline Dumbbell Curl",
  "EZ Curl": "EZ Bar Curl",
  "EZ-Bar Biceps Curl": "EZ Bar Curl",
  "Scott Curl": "Preacher Curl",
  "Cable Biceps Curl": "Cable Bicep Curl",
  "Cable Curl": "Cable Bicep Curl",
  "Low Cable Curl": "Cable Bicep Curl",
  "Dumbbell Concentration Curl": "Concentration Curl",
  "Alternating Dumbbell Biceps Curl": "Alternating Dumbbell Curl",
  "Alternate Dumbbell Curl": "Alternating Dumbbell Curl",
  "Seated Dumbbell Biceps Curl": "Seated Dumbbell Curl",
  "Pinwheel Curl": "Cross-Body Hammer Curl",
  "Incline Dumbbell Hammer Curl": "Incline Hammer Curl",
  "Single Arm Dumbbell Preacher Curl": "Dumbbell Preacher Curl",
  "Preacher Curl Machine": "Machine Preacher Curl",
  "Preacher Cable Curl": "Cable Preacher Curl",
  "Straight Bar Preacher Curl": "Barbell Preacher Curl",
  "Prone Incline Dumbbell Curl": "Dumbbell Spider Curl",
  "EZ Barbell Spider Curl": "EZ-Bar Spider Curl",
  "Drag Curl": "Barbell Drag Curl",
  "Wall Barbell Curl": "Barbell Wall Curl",
  "One Arm Cable Curl": "Single-Arm Cable Curl",
  "Behind the Back Cable Curl": "Bayesian Cable Curl",
  "Bayesian Curl": "Bayesian Cable Curl",
  "Double Biceps Cable Curl": "High Cable Curl",
  "Cable Hammer Curl": "Rope Hammer Curl",
  "Rope Cable Curl": "Rope Hammer Curl",
  "Band Curl": "Resistance Band Biceps Curl",
  "Resistance Band Bicep Curl": "Resistance Band Biceps Curl",
  "Band Hammer Curl": "Resistance Band Hammer Curl",
  "Kettlebell Curl": "Kettlebell Biceps Curl",
  "Ring Curl": "Ring Biceps Curl",
  "Ring Bicep Curl": "Ring Biceps Curl",
  "Skull Crusher": "Barbell Skull Crusher",
  "Barbell Skull Crushers": "Barbell Skull Crusher",
  "Lying Barbell Triceps Extension": "Barbell Skull Crusher",
  "Dumbbell Skull Crushers": "Dumbbell Skull Crusher",
  "Lying Dumbbell Triceps Extension": "Dumbbell Skull Crusher",
  "Dumbbell Overhead Triceps Extension": "Overhead Dumbbell Triceps Extension",
  "Two-Hand Dumbbell Triceps Extension": "Overhead Dumbbell Triceps Extension",
  "Single-Arm Overhead Dumbbell Triceps Extension": "Single-Arm Dumbbell Triceps Extension",
  "Barbell Overhead Triceps Extension": "Overhead Barbell Triceps Extension",
  "Cable Overhead Triceps Extension": "Overhead Cable Triceps Extension",
  "Overhead Rope Extension": "Overhead Cable Triceps Extension",
  "Rope Pushdown": "Rope Triceps Pushdown",
  "Rope Triceps Pressdown": "Rope Triceps Pushdown",
  "Cable Rope Pushdown": "Rope Triceps Pushdown",
  "Straight Bar Pushdown": "Straight Bar Triceps Pushdown",
  "Straight Bar Triceps Pressdown": "Straight Bar Triceps Pushdown",
  "Reverse Grip Pushdown": "Reverse-Grip Triceps Pushdown",
  "Underhand Cable Pushdown": "Reverse-Grip Triceps Pushdown",
  "Bench Dip": "Bench Dips",
  "Close Grip Barbell Bench Press": "Close-Grip Bench Press",
  "Close-Grip Barbell Press": "Close-Grip Bench Press",
  "CGBP": "Close-Grip Bench Press",
  "Close Grip Smith Machine Bench Press": "Smith Machine Close-Grip Bench Press",
  "Close Grip Floor Press": "Close-Grip Barbell Floor Press",
  "Neutral Grip Close Grip Dumbbell Press": "Close-Grip Dumbbell Bench Press",
  "EZ Bar Skull Crushers": "EZ-Bar Skull Crusher",
  "Lying EZ Bar Triceps Extension": "EZ-Bar Skull Crusher",
  "Incline Dumbbell Triceps Extension": "Incline Dumbbell Skull Crusher",
  "Cable Skull Crusher": "Lying Cable Triceps Extension",
  "One Arm Dumbbell Skull Crusher": "Single-Arm Dumbbell Skull Crusher",
  "Dumbbell Kickback": "Dumbbell Triceps Kickback",
  "Triceps Kickback": "Dumbbell Triceps Kickback",
  "One Arm Cable Kickback": "Cable Triceps Kickback",
  "Single Arm Pushdown": "Single-Arm Cable Triceps Pushdown",
  "One Arm Triceps Pressdown": "Single-Arm Cable Triceps Pushdown",
  "V Bar Pushdown": "V-Bar Triceps Pushdown",
  "V Bar Triceps Pressdown": "V-Bar Triceps Pushdown",
  "Overhead EZ Bar Triceps Extension": "EZ-Bar Overhead Triceps Extension",
  "One Arm Overhead Cable Extension": "Single-Arm Overhead Cable Triceps Extension",
  "Band Pushdown": "Resistance Band Triceps Pushdown",
  "Overhead Band Extension": "Resistance Band Overhead Triceps Extension",
  "Triceps Dips": "Parallel Bar Triceps Dips",
  "Upright Parallel Bar Dips": "Parallel Bar Triceps Dips",
  "Machine Triceps Dip": "Seated Dip Machine",
  "Triceps Extension Machine": "Machine Triceps Extension",
  "Bodyweight Skull Crusher": "Bodyweight Triceps Extension",
  "Single Arm Cable Triceps Kickback": "Cable Triceps Kickback",
  "Farmer Carry": "Farmer's Walk",
  "Farmers Walk": "Farmer's Walk",
  "Dumbbell Farmer Carry": "Farmer's Walk",
  "Barbell Wrist Curl": "Wrist Curl",
  "Palms Up Barbell Wrist Curl": "Wrist Curl",
  "Reverse Barbell Wrist Curl": "Reverse Wrist Curl",
  "Barbell Wrist Extension": "Reverse Wrist Curl",
  "Reverse Curl": "Reverse Barbell Curl",
  "Barbell Reverse Curl": "Reverse Barbell Curl",
  "Plate Pinch": "Plate Pinch Hold",
  "Wrist Roller Curl": "Wrist Roller",
  "Single Arm Dumbbell Wrist Curl": "Dumbbell Wrist Curl",
  "Dumbbell Wrist Extension": "Reverse Dumbbell Wrist Curl",
  "Dumbbell Reverse Wrist Curl": "Reverse Dumbbell Wrist Curl",
  "Low Cable Wrist Curl": "Cable Wrist Curl",
  "Cable Wrist Extension": "Reverse Cable Wrist Curl",
  "Cable Reverse Wrist Curl": "Reverse Cable Wrist Curl",
  "EZ Bar Reverse Curl": "Reverse EZ Bar Curl",
  "Dumbbell Reverse Curl": "Reverse Dumbbell Curl",
  "Cable Reverse Curl": "Reverse Cable Curl",
  "Behind Back Wrist Curl": "Behind-the-Back Barbell Wrist Curl",
  "Gripper Squeeze": "Hand Gripper Squeeze",
  "Rubber Band Finger Extension": "Banded Finger Extension",
  "Suitcase Walk": "Suitcase Carry",
  "Single Arm Farmer Carry": "Suitcase Carry",
  "Hex Bar Carry": "Trap Bar Carry",
  "Trap Bar Farmers Walk": "Trap Bar Carry",
  "Crunch": "Crunches",
  "Floor Crunch": "Crunches",
  "Kneeling Cable Crunch": "Cable Crunch",
  "Rope Crunch": "Cable Crunch",
  "Hanging Leg Raises": "Hanging Leg Raise",
  "Hanging Knee Raise": "Hanging Knee Raises",
  "Lying Leg Raise": "Lying Leg Raises",
  "Reverse Crunches": "Reverse Crunch",
  "Forearm Plank": "Plank",
  "Elbow Plank": "Plank",
  "Side Bridge": "Side Plank",
  "V Up": "V-Ups",
  "Russian Twist": "Russian Twists",
  "Cable Pallof Press": "Pallof Press",
  "High to Low Cable Woodchop": "Cable Woodchops",
  "Cable Wood Chop": "Cable Woodchops",
  "Landmine 180": "Landmine Rotation",
  "Rotational Medicine Ball Throw": "Medicine Ball Rotational Throw",
  "Superman Isometric Hold": "Superman Hold",
  "TGU": "Turkish Get-Up",
  "Sit Ups": "Sit-Up",
  "Situp": "Sit-Up",
  "Bicycle Crunches": "Bicycle Crunch",
  "Alternating Heel Touches": "Heel Taps",
  "Heel Touches": "Heel Taps",
  "Toe Touch Crunches": "Toe Touch Crunch",
  "Deadbug": "Dead Bug",
  "Bird Dog Exercise": "Bird Dog",
  "Hollow Hold": "Hollow Body Hold",
  "Shoulder Tap Plank": "Plank Shoulder Taps",
  "Kneeling Ab Wheel Rollout": "Ab Wheel Rollout",
  "Ab Roller": "Ab Wheel Rollout",
  "Swiss Ball Rollout": "Stability Ball Rollout",
  "Swiss Ball Knee Tuck": "Stability Ball Knee Tuck",
  "Decline Bench Sit Up": "Decline Sit-Up",
  "Ab Crunch Machine": "Machine Abdominal Crunch",
  "Seated Machine Crunch": "Machine Abdominal Crunch",
  "Dumbbell Side Bends": "Dumbbell Side Bend",
  "Captain's Chair Knee Raise": "Captain Chair Knee Raise",
  "Vertical Knee Raise": "Captain Chair Knee Raise",
  "Low to High Cable Chop": "Cable Low-to-High Woodchop",
  "EZ-Bar Preacher Curl": "Preacher Curl",
};
for (const [alias, canonical] of Object.entries(exerciseAliases)) {
  const exercise = byName.get(normalizeExerciseName(canonical));
  const key = normalizeExerciseName(alias);
  if (!exercise || (byName.has(key) && byName.get(key) !== exercise)) {
    throw new Error(`Invalid or conflicting exercise alias: ${alias}`);
  }
  byName.set(key, exercise);
}
const freeExerciseDbByName = new Map(FREE_EXERCISE_DB_CATALOG.map(exercise => [normalizeExerciseName(exercise.name), exercise]));
export const catalogExercise = (name: string) => {
  const key = normalizeExerciseName(name);
  return byName.get(key) ?? freeExerciseDbByName.get(key);
};
