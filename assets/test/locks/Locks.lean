/-!
A model of locked elements with one shadow copy of the server page.
See LAWS.md for the laws. The model covers elements with IDs, their content and their
order. It doesn't cover client state, hooks, components or how diffs are applied.
-/

namespace Locks

/-- A list of elements. Each has an ID, a value (tag, attributes and text), children and
following siblings. -/
inductive Page where
  | nil
  | cons (id val : Nat) (children rest : Page)
  deriving DecidableEq, Repr

open Page

def ids : Page → List Nat
  | nil => []
  | cons i _ c r => i :: (ids c ++ ids r)

/-- The value and children of an element. -/
def find (x : Nat) : Page → Option (Nat × Page)
  | nil => none
  | cons i v c r => if i = x then some (v, c) else (find x c).or (find x r)

/-- Removes elements, together with their content. -/
def prune (E : List Nat) : Page → Page
  | nil => nil
  | cons i v c r => if i ∈ E then prune E r else cons i v (prune E c) (prune E r)

/-- The elements of the server page that are not inside of a locked element. -/
def outside (locked : Nat → Bool) (page : Page) : Page → List Nat
  | nil => []
  | cons i _ c r =>
    i :: ((if locked i && (find i page).isSome then [] else outside locked page c)
      ++ outside locked page r)

def build (locked : Nat → Bool) (page : Page) (E : List Nat) : Page → Page
  | nil => nil
  | cons i v c r =>
    match locked i, find i page with
    | true, some (v', c') => cons i v' (prune E c') (build locked page E r)
    | _, _ => cons i v (build locked page E c) (build locked page E r)

/-- The algorithm: the new page for a shadow, the set of locks and the old page. Locked
elements keep their old content, except for elements that are needed outside. -/
def sync (locked : Nat → Bool) (shadow page : Page) : Page :=
  build locked page (outside locked page shadow) shadow

/-! ### Law 1: unique IDs -/

theorem mem_cons {x i v} {c r : Page} :
    x ∈ ids (cons i v c r) ↔ x = i ∨ x ∈ ids c ∨ x ∈ ids r := by
  simp [ids]

theorem nodup_cons {i v} {c r : Page} : (ids (cons i v c r)).Nodup ↔
    i ∉ ids c ∧ i ∉ ids r ∧ (ids c).Nodup ∧ (ids r).Nodup ∧
    ∀ x, x ∈ ids c → x ∉ ids r := by
  simp only [ids, List.nodup_cons, List.mem_append, not_or, List.nodup_append]
  grind

theorem find_cons {x v c i w} {a b : Page} : find x (cons i w a b) = some (v, c) ↔
    (i = x ∧ w = v ∧ a = c) ∨ (i ≠ x ∧ find x a = some (v, c)) ∨
    (i ≠ x ∧ find x a = none ∧ find x b = some (v, c)) := by
  by_cases h : i = x
  · simp [find, h]
  · cases hf : find x a <;> simp [find, h, hf]

theorem find_cons_none {x i w} {a b : Page} : find x (cons i w a b) = none ↔
    i ≠ x ∧ find x a = none ∧ find x b = none := by
  by_cases h : i = x <;> simp [find, h]

theorem find_mem {x v c} : ∀ {p : Page}, find x p = some (v, c) →
    x ∈ ids p ∧ ∀ y ∈ ids c, y ∈ ids p := by
  intro p
  induction p with
  | nil => simp [find]
  | cons i w a b iha ihb => grind [find_cons, find_cons_none, ids]

theorem find_nodup {x v c} : ∀ {p : Page}, (ids p).Nodup → find x p = some (v, c) →
    (ids c).Nodup := by
  intro p
  induction p with
  | nil => simp [find]
  | cons i w a b iha ihb => grind [find_cons, find_cons_none, ids]

theorem mem_prune {E x} : ∀ {p : Page}, x ∈ ids (prune E p) → x ∈ ids p ∧ x ∉ E := by
  intro p
  induction p with
  | nil => simp [prune, ids]
  | cons i w a b iha ihb => grind [prune, ids]

theorem prune_nodup {E} : ∀ {p : Page}, (ids p).Nodup → (ids (prune E p)).Nodup := by
  intro p
  induction p with
  | nil => simp [prune]
  | cons i w a b iha ihb =>
    intro h
    obtain ⟨h1, h2, h3, h4, h5⟩ := nodup_cons.1 h
    by_cases hi : i ∈ E
    · simpa [prune, hi] using ihb h4
    · simp only [prune, hi, ite_false]
      exact nodup_cons.2 ⟨fun h => h1 (mem_prune h).1, fun h => h2 (mem_prune h).1,
        iha h3, ihb h4, fun x hx hy => h5 x (mem_prune hx).1 (mem_prune hy).1⟩

/-- Content of a removed element is removed, too. -/
theorem not_mem_prune {E j v c x} : ∀ {p : Page}, (ids p).Nodup → j ∈ E →
    find j p = some (v, c) → x ∈ ids c → x ∉ ids (prune E p) := by
  intro p
  induction p with
  | nil => simp [find]
  | cons i w a b iha ihb =>
    intro h hj hf hx hm
    obtain ⟨h1, h2, h3, h4, h5⟩ := nodup_cons.1 h
    have hb : x ∈ ids (prune E b) → x ∈ ids b := fun h => (mem_prune h).1
    have ha : x ∈ ids (prune E a) → x ∈ ids a := fun h => (mem_prune h).1
    by_cases hi : i ∈ E
    · simp only [prune, hi, ite_true] at hm
      rcases find_cons.1 hf with ⟨_, _, rfl⟩ | ⟨_, hf⟩ | ⟨_, _, hf⟩
      · exact h5 x hx (hb hm)
      · exact h5 x ((find_mem hf).2 x hx) (hb hm)
      · exact ihb h4 hj hf hx hm
    · simp only [prune, hi, ite_false] at hm
      rcases find_cons.1 hf with ⟨rfl, _, _⟩ | ⟨_, hf⟩ | ⟨_, _, hf⟩
      · exact hi hj
      · have hxa := (find_mem hf).2 x hx
        rcases mem_cons.1 hm with rfl | hm | hm
        · exact h1 hxa
        · exact iha h3 hj hf hx hm
        · exact h5 x hxa (hb hm)
      · have hxb := (find_mem hf).2 x hx
        rcases mem_cons.1 hm with rfl | hm | hm
        · exact h2 hxb
        · exact h5 x (ha hm) hxb
        · exact ihb h4 hj hf hx hm

/-- An element is kept by at most one lock. -/
theorem owner_unique {E i j v w c d x} : ∀ {p : Page}, (ids p).Nodup → i ∈ E → j ∈ E →
    find i p = some (v, c) → find j p = some (w, d) →
    x ∈ ids (prune E c) → x ∈ ids (prune E d) → i = j := by
  intro p
  induction p with
  | nil => simp [find]
  | cons k u a b iha ihb =>
    intro h hi hj hf hg hx hy
    obtain ⟨h1, h2, h3, h4, h5⟩ := nodup_cons.1 h
    have hxc := (mem_prune hx).1
    have hyd := (mem_prune hy).1
    rcases find_cons.1 hf with ⟨rfl, _, rfl⟩ | ⟨_, hf⟩ | ⟨_, _, hf⟩ <;>
    rcases find_cons.1 hg with ⟨rfl, _, rfl⟩ | ⟨_, hg⟩ | ⟨_, _, hg⟩
    · rfl
    · exact absurd hx (not_mem_prune h3 hj hg hyd)
    · exact absurd ((find_mem hg).2 x hyd) (h5 x hxc)
    · exact absurd hy (not_mem_prune h3 hi hf hxc)
    · exact iha h3 hi hj hf hg hx hy
    · exact absurd ((find_mem hg).2 x hyd) (h5 x ((find_mem hf).2 x hxc))
    · exact absurd ((find_mem hf).2 x hxc) (h5 x hyd)
    · exact absurd ((find_mem hf).2 x hxc) (h5 x ((find_mem hg).2 x hyd))
    · exact ihb h4 hi hj hf hg hx hy

theorem outside_subset {locked page x} : ∀ {s : Page},
    x ∈ outside locked page s → x ∈ ids s := by
  intro s
  induction s with
  | nil => simp [outside]
  | cons i v c r ihc ihr => grind [outside, ids]

/-- The two cases of the algorithm: an element is locked and on the page, or it isn't. -/
theorem cases (locked : Nat → Bool) (page : Page) (E) (i v : Nat) (c r : Page) :
    (∃ v' c', locked i = true ∧ find i page = some (v', c') ∧
      build locked page E (cons i v c r) =
        cons i v' (prune E c') (build locked page E r) ∧
      outside locked page (cons i v c r) = i :: outside locked page r) ∨
    (¬(locked i = true ∧ (find i page).isSome) ∧
      build locked page E (cons i v c r) =
        cons i v (build locked page E c) (build locked page E r) ∧
      outside locked page (cons i v c r) =
        i :: (outside locked page c ++ outside locked page r)) := by
  cases hl : locked i <;> rcases hf : find i page with _ | ⟨v', c'⟩
  · simp [build, outside, hl]
  · simp [build, outside, hl]
  · simp [build, outside, hl, hf]
  · exact .inl ⟨v', c', rfl, rfl, by simp [build, hl, hf], by simp [outside, hl, hf]⟩

theorem mem_build {locked page E x} : ∀ {s : Page}, x ∈ ids (build locked page E s) →
    x ∈ outside locked page s ∨
    ∃ i v c, i ∈ outside locked page s ∧ find i page = some (v, c) ∧
      x ∈ ids (prune E c) := by
  intro s
  induction s with
  | nil => simp [build, ids]
  | cons i v c r ihc ihr =>
    intro h
    rcases cases locked page E i v c r with ⟨v', c', _, hf, hb, ho⟩ | ⟨_, hb, ho⟩ <;>
      rw [hb] at h <;> rw [ho]
    · rcases mem_cons.1 h with rfl | h | h
      · simp
      · exact .inr ⟨i, v', c', by simp, hf, h⟩
      · rcases ihr h with h | ⟨j, w, d, hj, h⟩
        · simp [h]
        · exact .inr ⟨j, w, d, by simp [hj], h⟩
    · rcases mem_cons.1 h with rfl | h | h
      · simp
      · rcases ihc h with h | ⟨j, w, d, hj, h⟩
        · simp [h]
        · exact .inr ⟨j, w, d, by simp [hj], h⟩
      · rcases ihr h with h | ⟨j, w, d, hj, h⟩
        · simp [h]
        · exact .inr ⟨j, w, d, by simp [hj], h⟩

theorem build_nodup {locked page E} (hp : (ids page).Nodup) : ∀ {s : Page},
    (ids s).Nodup → (∀ x ∈ outside locked page s, x ∈ E) →
    (ids (build locked page E s)).Nodup := by
  intro s
  induction s with
  | nil => simp [build, ids]
  | cons i v c r ihc ihr =>
    intro hs hE
    obtain ⟨h1, h2, h3, h4, h5⟩ := nodup_cons.1 hs
    -- an element outside of locks is never part of kept content
    have new : ∀ {t x}, x ∈ E → x ∈ ids (build locked page E t) →
        x ∈ outside locked page t := by
      intro t x hx hm
      rcases mem_build hm with h | ⟨_, _, _, _, _, h⟩
      · exact h
      · exact absurd hx (mem_prune h).2
    rcases cases locked page E i v c r with ⟨v', c', _, hf, hb, ho⟩ | ⟨_, hb, ho⟩ <;>
      rw [hb] <;> rw [ho] at hE
    · have hi : i ∈ E := hE i (by simp)
      have hr : ∀ x ∈ outside locked page r, x ∈ E := fun x h => hE x (by simp [h])
      refine nodup_cons.2 ⟨fun h => (mem_prune h).2 hi,
        fun h => h2 (outside_subset (new hi h)), prune_nodup (find_nodup hp hf),
        ihr h4 hr, fun x hx hy => ?_⟩
      rcases mem_build hy with h | ⟨j, w, d, hj, hg, h⟩
      · exact (mem_prune hx).2 (hr x h)
      · have := owner_unique hp hi (hr j hj) hf hg hx h
        exact h2 (this ▸ outside_subset hj)
    · have hi : i ∈ E := hE i (by simp)
      have hc : ∀ x ∈ outside locked page c, x ∈ E := fun x h => hE x (by simp [h])
      have hr : ∀ x ∈ outside locked page r, x ∈ E := fun x h => hE x (by simp [h])
      refine nodup_cons.2 ⟨fun h => h1 (outside_subset (new hi h)),
        fun h => h2 (outside_subset (new hi h)), ihc h3 hc, ihr h4 hr,
        fun x hx hy => ?_⟩
      rcases mem_build hx with h | ⟨j, w, d, hj, hg, h⟩
      · exact h5 x (outside_subset h) (outside_subset (new (hc x h) hy))
      · rcases mem_build hy with h' | ⟨k, w', d', hk, hg', h'⟩
        · exact (mem_prune h).2 (hr x h')
        · have := owner_unique hp (hc j hj) (hr k hk) hg hg' h h'
          exact h5 j (outside_subset hj) (this ▸ outside_subset hk)

theorem unique_ids {locked shadow page} (hs : (ids shadow).Nodup)
    (hp : (ids page).Nodup) : (ids (sync locked shadow page)).Nodup :=
  build_nodup hp hs (fun _ h => h)

/-! ### Law 2: convergence -/

theorem build_unlocked {page E} : ∀ s, build (fun _ => false) page E s = s := by
  intro s
  induction s with
  | nil => rfl
  | cons i v c r ihc ihr => simp [build, ihc, ihr]

theorem convergence (shadow page) : sync (fun _ => false) shadow page = shadow :=
  build_unlocked shadow

/-! ### Law 3: current outside of locks -/

/-- Hides the value and content of locked elements. -/
def mask (locked : Nat → Bool) : Page → Page
  | nil => nil
  | cons i v c r =>
    if locked i then cons i 0 nil (mask locked r)
    else cons i v (mask locked c) (mask locked r)

theorem build_mask {locked page E} : ∀ s,
    mask locked (build locked page E s) = mask locked s := by
  intro s
  induction s with
  | nil => rfl
  | cons i v c r ihc ihr => grind [build, mask]

theorem current_outside (locked shadow page) :
    mask locked (sync locked shadow page) = mask locked shadow :=
  build_mask shadow

/-! ### Law 4: frozen inside of locks -/

theorem find_none {x} : ∀ {p : Page}, x ∉ ids p → find x p = none := by
  intro p
  induction p with
  | nil => simp [find]
  | cons i w a b iha ihb => grind [find_cons, find_cons_none, ids]

theorem build_find {locked page E i v c} (hl : locked i = true)
    (hf : find i page = some (v, c)) : ∀ {s : Page}, (ids s).Nodup →
    (∀ x ∈ outside locked page s, x ∈ E) → i ∈ outside locked page s →
    find i (build locked page E s) = some (v, prune E c) := by
  intro s
  induction s with
  | nil => simp [outside]
  | cons k w a b iha ihb =>
    intro hs hE hi
    have key : ∀ t : Page, (∀ x ∈ outside locked page t, x ∈ E) → i ∈ E →
        i ∉ outside locked page t → find i (build locked page E t) = none := by
      intro t _ hiE hn
      apply find_none
      intro hm
      rcases mem_build hm with h | ⟨_, _, _, _, _, h⟩
      · exact hn h
      · exact (mem_prune h).2 hiE
    have hiE := hE i hi
    obtain ⟨h1, h2, h3, h4, h5⟩ := nodup_cons.1 hs
    rcases cases locked page E k w a b with ⟨v', c', _, hg, hb, ho⟩ | ⟨hn, hb, ho⟩ <;>
      rw [hb] <;> rw [ho] at hE hi
    · by_cases hk : k = i
      · subst hk
        rw [hf] at hg
        cases hg
        simp [find]
      · have hib : i ∈ outside locked page b := by
          rcases List.mem_cons.1 hi with h | h
          · exact absurd h.symm hk
          · exact h
        have := ihb h4 (fun x h => hE x (by simp [h])) hib
        have hno : find i (prune E c') = none :=
          find_none fun h => (mem_prune h).2 hiE
        exact find_cons.2 (.inr (.inr ⟨hk, hno, this⟩))
    · have hk : k ≠ i := by
        rintro rfl
        exact hn ⟨hl, by simp [hf]⟩
      have hi' : i ∈ outside locked page a ∨ i ∈ outside locked page b := by
        rcases List.mem_cons.1 hi with h | h
        · exact absurd h.symm hk
        · exact List.mem_append.1 h
      have ha : ∀ x ∈ outside locked page a, x ∈ E := fun x h => hE x (by simp [h])
      have hb : ∀ x ∈ outside locked page b, x ∈ E := fun x h => hE x (by simp [h])
      rcases hi' with h | h
      · exact find_cons.2 (.inr (.inl ⟨hk, iha h3 ha h⟩))
      · have hna : i ∉ outside locked page a := fun h' =>
          h5 i (outside_subset h') (outside_subset h)
        exact find_cons.2 (.inr (.inr ⟨hk, key a ha hiE hna, ihb h4 hb h⟩))

/-- A locked element keeps its value. Its content only loses elements that are now
outside of locks. -/
theorem frozen {locked shadow page i v c} (hs : (ids shadow).Nodup)
    (hl : locked i = true) (hf : find i page = some (v, c))
    (hi : i ∈ outside locked page shadow) :
    find i (sync locked shadow page) = some (v, prune (outside locked page shadow) c) :=
  build_find hl hf hs (fun _ h => h) hi

theorem prune_eq {E} : ∀ {p : Page}, (∀ x ∈ ids p, x ∉ E) → prune E p = p := by
  intro p
  induction p with
  | nil => simp [prune]
  | cons i w a b iha ihb => grind [prune, ids]

/-- If nothing is needed outside, a locked element doesn't change at all. -/
theorem frozen_exactly {locked shadow page i v c} (hs : (ids shadow).Nodup)
    (hl : locked i = true) (hf : find i page = some (v, c))
    (hi : i ∈ outside locked page shadow)
    (hn : ∀ x ∈ ids c, x ∉ outside locked page shadow) :
    find i (sync locked shadow page) = some (v, c) := by
  rw [frozen hs hl hf hi, prune_eq hn]

/-! ### Sessions -/

/-- A step replaces the server page (a diff) or the set of locks (an event or ack). The
order of acks is not restricted. -/
inductive Step where
  | diff (shadow : Page)
  | locks (locked : Nat → Bool)

structure State where
  shadow : Page
  locked : Nat → Bool
  page : Page

def step (s : State) : Step → State
  | .diff shadow => { s with shadow, page := sync s.locked shadow s.page }
  | .locks locked => { s with locked, page := sync locked s.shadow s.page }

def ValidStep : Step → Prop
  | .diff shadow => (ids shadow).Nodup
  | .locks _ => True

/-- The page has unique IDs after every step of every session. -/
theorem session_unique_ids : ∀ (steps : List Step) (s : State),
    (ids s.shadow).Nodup → (ids s.page).Nodup → (∀ t ∈ steps, ValidStep t) →
    (ids (steps.foldl step s).page).Nodup := by
  intro steps
  induction steps with
  | nil => intro s _ hp _; exact hp
  | cons t ts ih =>
    intro s hs hp ht
    have h := ht t (by simp)
    have hts : ∀ t ∈ ts, ValidStep t := fun u hu => ht u (by simp [hu])
    cases t with
    | diff shadow => exact ih _ h (unique_ids h hp) hts
    | locks locked => exact ih _ hs (unique_ids hs hp) hts

/-- After any session, releasing all locks shows the server page. -/
theorem session_convergence (steps : List Step) (s : State) :
    (step (steps.foldl step s) (.locks fun _ => false)).page
      = (steps.foldl step s).shadow :=
  convergence _ _

/-! ### Known gap: law 7

Element 2 is locked and moves into the locked element 1. It is hidden until 1 is
released, and the page forgets its frozen value 0. When 1 is released first, the new
value 9 is shown, although 2 is still locked. -/

example :
    let start : State :=
      { shadow := cons 1 0 nil (cons 2 0 nil nil), locked := fun _ => false,
        page := cons 1 0 nil (cons 2 0 nil nil) }
    let steps := [.locks fun i => i == 1 || i == 2, .diff (cons 1 0 (cons 2 9 nil nil) nil),
      .locks fun i => i == 2]
    (steps.foldl step start).page = cons 1 0 (cons 2 9 nil nil) nil := by
  decide

end Locks

#print axioms Locks.session_unique_ids
#print axioms Locks.session_convergence
#print axioms Locks.current_outside
#print axioms Locks.frozen_exactly
