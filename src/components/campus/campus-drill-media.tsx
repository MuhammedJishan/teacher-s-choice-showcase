import { useState } from "react";
import {
  Play,
  Video,
  MessageSquare,
  Send,
  X,
  Clock,
  Shield,
  Flame,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  FireExtinguisherIllustration,
  CorridorSmokeIllustration,
  CampusSafetyReviewIllustration,
  EvacuationMusterIllustration,
} from "./drill-media-illustrations";

interface Comment {
  id: string;
  author: string;
  role: string;
  time: string;
  text: string;
}

export function CampusDrillMedia() {
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoProgress] = useState(38);
  const [newComment, setNewComment] = useState("");
  const [comments, setComments] = useState<Comment[]>([
    {
      id: "1",
      author: "Prof. Rajesh Nair (Demonstration Faculty)",
      role: "Campus Safety Coordinator",
      time: "25m ago",
      text: "Alliance University Central Campus fire drill scheduled for Thursday. Please remind students about the R.A.C.E. protocol and verify Door 1 and Door 6 clear corridors.",
    },
    {
      id: "2",
      author: "Aarav Sharma (Sample Learner)",
      role: "Student Safety Scout",
      time: "1 hour ago",
      text: "The student safety scouts inspected the chemistry laboratory equipment. Fire blanket and eyewash station are fully stocked.",
    },
    {
      id: "3",
      author: "Campus Health Representative (Demonstration Role)",
      role: "Alliance University Health Centre",
      time: "3 hours ago",
      text: "Remember that minor thermal burns must be cooled under running water for 20 minutes before applying sterile dressings. Avoid ice or butter.",
    },
  ]);

  const handleAddComment = () => {
    if (!newComment.trim()) return;
    setComments((prev) => [
      {
        id: Date.now().toString(),
        author: "You (Active Learner)",
        role: "Student Safety Scout",
        time: "Just now",
        text: newComment.trim(),
      },
      ...prev,
    ]);
    setNewComment("");
    toast.success("Observation posted to Demonstration Noticeboard!");
  };

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-blue-100 px-2 py-0.5 text-xs font-black text-blue-800">
              COMMUNITY DRILLS & MEDIA
            </span>
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              DEMONSTRATION MEDIA
            </span>
          </div>
          <h3 className="mt-1 text-lg sm:text-xl font-bold text-slate-900">
            Campus Fire Safety Drills & Educational Media
          </h3>
          <p className="text-xs text-slate-500">
            Alliance University – Central Campus · Educational demonstration gallery & simulated
            walkthrough
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => setShowVideoModal(true)}
            className="rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white shadow-xs"
          >
            <Video className="size-4 mr-1.5" /> Watch Simulated Walkthrough
          </Button>
        </div>
      </div>

      {/* Featured Video Card Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 text-white shadow-md">
        <div className="relative grid items-center gap-6 p-6 sm:p-7 md:grid-cols-[1.2fr_1fr]">
          <div className="space-y-3 z-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
              <Flame className="size-3.5" />
              <span>Alliance University Drill Series · Demonstration Video 04</span>
            </div>

            <h4 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Campus Evacuation & Extinguisher Operation Walkthrough
            </h4>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-lg">
              Follow safety officers and student scouts through simulated building evacuation,
              navigating smoke-filled corridors with the low-crawl method, and applying the P.A.S.S.
              fire extinguisher technique.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-400 font-medium">
              <span className="flex items-center gap-1">
                <Clock className="size-3.5 text-red-400" /> Duration: 4:15 min (Simulated)
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Shield className="size-3.5 text-blue-400" /> NFPA 101 Educational Alignment
              </span>
              <span>•</span>
              <span className="text-emerald-400 font-bold">+100 XP On Completion</span>
            </div>

            <div className="pt-2">
              <Button
                onClick={() => setShowVideoModal(true)}
                className="rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white shadow-lg transition-transform hover:scale-105"
              >
                <Play className="size-4 mr-1.5 fill-current" /> Play Demonstration Video
              </Button>
            </div>
          </div>

          {/* Interactive Video Poster with Pulsing Play Button */}
          <div
            onClick={() => setShowVideoModal(true)}
            className="group relative cursor-pointer overflow-hidden rounded-2xl border border-slate-700 shadow-xl bg-slate-900"
          >
            <div className="h-48 sm:h-56 w-full">
              <CorridorSmokeIllustration className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent" />

            {/* Centered Play Button */}
            <div className="absolute inset-0 grid place-items-center">
              <div className="grid size-16 place-items-center rounded-full bg-red-600 text-white shadow-2xl transition-transform group-hover:scale-110">
                <Play className="size-7 fill-current translate-x-0.5" />
              </div>
            </div>

            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs font-semibold text-white drop-shadow-md">
              <span>Demonstration Walkthrough: Corridor Egress</span>
              <span className="rounded bg-black/60 px-2 py-0.5 text-[11px] backdrop-blur-xs">
                4:15 (Simulated)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Campus Drill Photos Grid with Code-Generated SVG Illustrations */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <h4 className="font-bold text-sm sm:text-base text-slate-900">
              Campus Fire Safety Drill Visual Guides
            </h4>
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              DEMONSTRATION ILLUSTRATIONS
            </span>
          </div>
          <span className="text-xs text-slate-500 font-medium">4 Educational Guides</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Extinguisher P.A.S.S. Guide",
              illustration: <FireExtinguisherIllustration />,
              location: "Main Courtyard Plaza (Awaiting campus verification)",
              category: "Extinguisher P.A.S.S.",
              date: "Module Guide",
            },
            {
              title: "Corridor Smoke Egress Simulation",
              illustration: <CorridorSmokeIllustration />,
              location: "Engineering Block (Demonstration CAD Layout)",
              category: "Smoke Egress Pathway",
              date: "Simulation Brief",
            },
            {
              title: "Campus Safety Protocol Review",
              illustration: <CampusSafetyReviewIllustration />,
              location: "Faculty Assembly Room (Awaiting campus verification)",
              category: "Faculty Protocol",
              date: "Audit Guide",
            },
            {
              title: "Evacuation Muster Protocol",
              illustration: <EvacuationMusterIllustration />,
              location: "Campus Muster Zone (Awaiting campus verification)",
              category: "Muster Count Protocol",
              date: "Drill Standards",
            },
          ].map((card) => (
            <div
              key={card.title}
              className="group overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs transition-all hover:shadow-md"
            >
              <div className="relative h-36 w-full overflow-hidden bg-slate-950">
                {card.illustration}
                <span className="absolute bottom-2 left-2 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                  {card.category}
                </span>
                <span className="absolute top-2 right-2 rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-slate-800 backdrop-blur-xs">
                  {card.date}
                </span>
              </div>
              <div className="p-3 space-y-1">
                <h5 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">
                  {card.title}
                </h5>
                <p className="text-[11px] text-slate-500 line-clamp-1">{card.location}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Campus Safety Noticeboard & Student Discussion */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-blue-100 text-blue-700">
              <MessageSquare className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm sm:text-base text-slate-900">
                  Campus Safety Discussion & Drill Noticeboard
                </h4>
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  DEMONSTRATION THREAD
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Sample peer observations, safety coordinator tips, and drill Q&A (Demonstration
                Data)
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            {comments.length} Posts
          </span>
        </div>

        {/* Comment Input */}
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Share a safety observation or ask about evacuation drills..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddComment()}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
          <Button
            size="sm"
            onClick={handleAddComment}
            className="rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white px-4"
          >
            <Send className="size-3.5 mr-1" /> Post
          </Button>
        </div>

        {/* Comments Feed */}
        <div className="space-y-3 pt-2">
          {comments.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-slate-900">{c.author}</span>
                  <span className="rounded bg-blue-100 px-1.5 py-0.2 text-[10px] font-semibold text-blue-700">
                    {c.role}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400">{c.time}</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{c.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Video Player Modal: Clearly identified as Demonstration Video Player */}
      {showVideoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 text-white shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                  Alliance University – Central Campus · Demonstration Video Player
                </span>
                <h4 className="text-base font-bold text-white">
                  Campus Evacuation & Extinguisher Walkthrough (Simulated Media)
                </h4>
              </div>
              <button
                onClick={() => {
                  setShowVideoModal(false);
                  setIsPlaying(false);
                }}
                className="grid size-8 place-items-center rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Video Canvas Simulation */}
            <div className="relative aspect-video w-full overflow-hidden bg-black">
              <CorridorSmokeIllustration className="h-full w-full object-cover" />

              {/* Play overlay or playing state indicator */}
              <div
                onClick={() => setIsPlaying(!isPlaying)}
                className="absolute inset-0 flex items-center justify-center bg-black/40 cursor-pointer"
              >
                <div className="grid size-20 place-items-center rounded-full bg-red-600 text-white shadow-2xl transition-transform hover:scale-110">
                  <Play className={`size-8 fill-current ${isPlaying ? "opacity-30" : ""}`} />
                </div>
              </div>

              {/* Live Overlay Badge */}
              <div className="absolute top-4 left-4 rounded-full bg-red-600/90 px-3 py-1 text-xs font-bold text-white flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-white animate-ping" />
                <span>{isPlaying ? "SIMULATING PLAYBACK" : "PAUSED (DEMO PLAYER)"}</span>
              </div>
            </div>

            {/* Explicit Academic Disclaimer */}
            <div className="mx-6 mt-4 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
              <AlertTriangle className="size-4 shrink-0 text-amber-400" />
              <span>
                <b>Demonstration Video Simulation:</b> This interactive demonstration player
                simulates educational timeline navigation. It is not connected to a live camera or
                municipal video feed.
              </span>
            </div>

            {/* Video Progress & Timeline Chapters */}
            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-400 font-mono">
                  <span>01:37 / 04:15</span>
                  <span>Chapter 2: Corridor Smoke Egress</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-red-600" style={{ width: `${videoProgress}%` }} />
                </div>
              </div>

              {/* Chapters */}
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                {[
                  { time: "0:00", title: "Alarm Trigger" },
                  { time: "1:15", title: "Low-Crawl Egress" },
                  { time: "2:30", title: "Extinguisher PASS" },
                  { time: "3:45", title: "Roll Call Assembly" },
                ].map((ch) => (
                  <div
                    key={ch.time}
                    className="rounded-xl border border-slate-800 bg-slate-800/60 p-2 text-slate-300"
                  >
                    <span className="font-mono text-red-400 font-bold">{ch.time}</span>
                    <p className="text-[10px] text-slate-400 mt-0.5">{ch.title}</p>
                  </div>
                ))}
              </div>

              {/* Learning Note */}
              <div className="rounded-xl border border-slate-800 bg-slate-800/40 p-3 text-xs text-slate-300">
                <b>Key Learning:</b> When evacuating smoke-filled hallways, always maintain physical
                contact with the wall to prevent disorientation. Evacuate through designated
                emergency exits (Door 1 or Door 6).
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
