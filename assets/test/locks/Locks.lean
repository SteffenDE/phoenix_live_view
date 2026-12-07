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

def append : Page → Page → Page
  | nil, q => q
  | cons i v c r, q => cons i v c (append r q)

/-- One element without content for each ID. -/
def stubs : List Nat → Page
  | [] => nil
  | i :: is => cons i 0 nil (stubs is)

/-- The new page for a shadow, the set of locks and the elements that the client knows.
Locked elements keep their old content, except for elements that are needed outside. -/
def sync (locked : Nat → Bool) (shadow known : Page) : Page :=
  build locked known (outside locked known shadow) shadow

/-- Locked elements that are still part of the server page, but not visible, because the
server moved them into another locked element. -/
def hidden (locked : Nat → Bool) (shadow known : Page) : List Nat :=
  (ids known).filter fun i =>
    locked i && decide (i ∈ ids shadow) && decide (i ∉ ids (sync locked shadow known))

/-- The hidden elements with their old content. The client keeps them aside. -/
def park (locked : Nat → Bool) (shadow known : Page) : Page :=
  let H := hidden locked shadow known
  build locked known (outside locked known shadow ++ H) (stubs H)

/-- Everything that the client knows after a step: the page and the parked elements. -/
def remember (locked : Nat → Bool) (shadow known : Page) : Page :=
  append (sync locked shadow known) (park locked shadow known)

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
    ∃ i v c, i ∈ outside locked page s ∧ locked i = true ∧ find i page = some (v, c) ∧
      x ∈ ids (prune E c) := by
  intro s
  induction s with
  | nil => simp [build, ids]
  | cons i v c r ihc ihr =>
    intro h
    rcases cases locked page E i v c r with ⟨v', c', hl, hf, hb, ho⟩ | ⟨_, hb, ho⟩ <;>
      rw [hb] at h <;> rw [ho]
    · rcases mem_cons.1 h with rfl | h | h
      · simp
      · exact .inr ⟨i, v', c', by simp, hl, hf, h⟩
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

/-- An element outside of locks is never part of kept content. -/
theorem mem_outside {locked page E x} {s : Page} (hx : x ∈ E)
    (h : x ∈ ids (build locked page E s)) : x ∈ outside locked page s := by
  rcases mem_build h with h | ⟨_, _, _, _, _, _, h⟩
  · exact h
  · exact absurd hx (mem_prune h).2

theorem outside_mem {locked page E x} : ∀ {s : Page}, x ∈ outside locked page s →
    x ∈ ids (build locked page E s) := by
  intro s
  induction s with
  | nil => simp [outside]
  | cons i v c r ihc ihr =>
    intro h
    rcases cases locked page E i v c r with ⟨v', c', _, _, hb, ho⟩ | ⟨_, hb, ho⟩ <;>
      rw [hb] <;> rw [ho] at h <;> apply mem_cons.2
    · rcases List.mem_cons.1 h with h | h
      · exact .inl h
      · exact .inr (.inr (ihr h))
    · rcases List.mem_cons.1 h with h | h
      · exact .inl h
      · rcases List.mem_append.1 h with h | h
        · exact .inr (.inl (ihc h))
        · exact .inr (.inr (ihr h))

theorem outside_nodup {locked page} : ∀ {s : Page}, (ids s).Nodup →
    (outside locked page s).Nodup := by
  intro s
  induction s with
  | nil => simp [outside]
  | cons i v c r ihc ihr =>
    intro h
    obtain ⟨h1, h2, h3, h4, h5⟩ := nodup_cons.1 h
    rcases cases locked page [] i v c r with ⟨_, _, _, _, _, ho⟩ | ⟨_, _, ho⟩ <;> rw [ho]
    · exact List.nodup_cons.2 ⟨fun h => h2 (outside_subset h), ihr h4⟩
    · refine List.nodup_cons.2 ⟨fun h => ?_, List.nodup_append.2
        ⟨ihc h3, ihr h4, fun a ha b hb e => ?_⟩⟩
      · rcases List.mem_append.1 h with h | h
        · exact h1 (outside_subset h)
        · exact h2 (outside_subset h)
      · exact h5 a (outside_subset ha) (e ▸ outside_subset hb)

theorem build_nodup {locked page E} (hp : (ids page).Nodup) : ∀ {s : Page},
    (outside locked page s).Nodup → (∀ x ∈ outside locked page s, x ∈ E) →
    (ids (build locked page E s)).Nodup := by
  intro s
  induction s with
  | nil => simp [build, ids]
  | cons i v c r ihc ihr =>
    intro hs hE
    rcases cases locked page E i v c r with ⟨v', c', _, hf, hb, ho⟩ | ⟨_, hb, ho⟩ <;>
      rw [hb] <;> rw [ho] at hE hs <;> obtain ⟨hi', hs⟩ := List.nodup_cons.1 hs
    · have hi : i ∈ E := hE i (by simp)
      have hr : ∀ x ∈ outside locked page r, x ∈ E := fun x h => hE x (by simp [h])
      refine nodup_cons.2 ⟨fun h => (mem_prune h).2 hi, fun h => hi' (mem_outside hi h),
        prune_nodup (find_nodup hp hf), ihr hs hr, fun x hx hy => ?_⟩
      rcases mem_build hy with h | ⟨j, w, d, hj, _, hg, h⟩
      · exact (mem_prune hx).2 (hr x h)
      · exact hi' (owner_unique hp hi (hr j hj) hf hg hx h ▸ hj)
    · have hi : i ∈ E := hE i (by simp)
      have hc : ∀ x ∈ outside locked page c, x ∈ E := fun x h => hE x (by simp [h])
      have hr : ∀ x ∈ outside locked page r, x ∈ E := fun x h => hE x (by simp [h])
      obtain ⟨sc, sr, hd⟩ := List.nodup_append.1 hs
      refine nodup_cons.2 ⟨fun h => hi' (by simp [mem_outside hi h]),
        fun h => hi' (by simp [mem_outside hi h]), ihc sc hc, ihr sr hr,
        fun x hx hy => ?_⟩
      rcases mem_build hx with h | ⟨j, w, d, hj, _, hg, h⟩
      · exact hd x h x (mem_outside (hc x h) hy) rfl
      · rcases mem_build hy with h' | ⟨k, w', d', hk, _, hg', h'⟩
        · exact (mem_prune h).2 (hr x h')
        · exact hd j hj k hk (owner_unique hp (hc j hj) (hr k hk) hg hg' h h')

theorem unique_ids {locked shadow known} (hs : (ids shadow).Nodup)
    (hk : (ids known).Nodup) : (ids (sync locked shadow known)).Nodup :=
  build_nodup hk (outside_nodup hs) (fun _ h => h)

/-! The parked elements don't share IDs with the page either. -/

theorem ids_append : ∀ p q : Page, ids (append p q) = ids p ++ ids q := by
  intro p q
  induction p with
  | nil => rfl
  | cons i v c r _ ih => simp [append, ids, ih]

theorem build_append {locked page E} : ∀ s t : Page,
    build locked page E (append s t) =
      append (build locked page E s) (build locked page E t) := by
  intro s t
  induction s with
  | nil => rfl
  | cons i v c r _ ih =>
    simp only [append, build]
    split <;> simp [append, ih]

theorem outside_append {locked page} : ∀ s t : Page,
    outside locked page (append s t) =
      outside locked page s ++ outside locked page t := by
  intro s t
  induction s with
  | nil => rfl
  | cons i v c r _ ih => simp [append, outside, ih]

theorem outside_stubs {locked page} : ∀ H, outside locked page (stubs H) = H := by
  intro H
  induction H with
  | nil => rfl
  | cons i is ih => simp [stubs, outside, ih]

theorem prune_append {E H} : ∀ {p : Page}, (∀ x ∈ ids (prune E p), x ∉ H) →
    prune (E ++ H) p = prune E p := by
  intro p
  induction p with
  | nil => simp [prune]
  | cons i v c r ihc ihr =>
    intro h
    by_cases hi : i ∈ E
    · simp only [prune, hi, ite_true] at h
      simp [prune, hi, ihr h]
    · simp only [prune, hi, ite_false] at h
      have hc := ihc fun x hx => h x (mem_cons.2 (.inr (.inl hx)))
      have hr := ihr fun x hx => h x (mem_cons.2 (.inr (.inr hx)))
      simp [prune, hi, h i (mem_cons.2 (.inl rfl)), hc, hr]

theorem build_hidden {locked page E H} : ∀ {s : Page},
    (∀ x ∈ ids (build locked page E s), x ∉ H) →
    build locked page (E ++ H) s = build locked page E s := by
  intro s
  induction s with
  | nil => simp [build]
  | cons i v c r ihc ihr =>
    intro h
    cases hl : locked i <;> rcases hf : find i page with _ | ⟨v', c'⟩ <;>
      simp only [build, hl, hf] at h ⊢ <;>
      rw [ihr fun x hx => h x (mem_cons.2 (.inr (.inr hx)))]
    · rw [ihc fun x hx => h x (mem_cons.2 (.inr (.inl hx)))]
    · rw [ihc fun x hx => h x (mem_cons.2 (.inr (.inl hx)))]
    · rw [ihc fun x hx => h x (mem_cons.2 (.inr (.inl hx)))]
    · rw [prune_append fun x hx => h x (mem_cons.2 (.inr (.inl hx)))]

theorem mem_hidden {locked shadow known i} : i ∈ hidden locked shadow known ↔
    i ∈ ids known ∧ locked i = true ∧ i ∈ ids shadow ∧
      i ∉ ids (sync locked shadow known) := by
  simp [hidden, and_assoc]

/-- The page and the parked elements are built like one page. -/
theorem remember_eq (locked shadow known) : remember locked shadow known =
    build locked known (outside locked known shadow ++ hidden locked shadow known)
      (append shadow (stubs (hidden locked shadow known))) := by
  rw [build_append, build_hidden fun x hx h => (mem_hidden.1 h).2.2.2 hx]
  rfl

theorem outside_remember (locked shadow known) :
    outside locked known (append shadow (stubs (hidden locked shadow known))) =
      outside locked known shadow ++ hidden locked shadow known := by
  rw [outside_append, outside_stubs]

theorem outside_hidden_nodup {locked shadow known} (hs : (ids shadow).Nodup)
    (hk : (ids known).Nodup) :
    (outside locked known shadow ++ hidden locked shadow known).Nodup :=
  List.nodup_append.2 ⟨outside_nodup hs, hk.filter _,
    fun a ha b hb e => (mem_hidden.1 (e ▸ hb)).2.2.2 (outside_mem ha)⟩

theorem unique_known {locked shadow known} (hs : (ids shadow).Nodup)
    (hk : (ids known).Nodup) : (ids (remember locked shadow known)).Nodup := by
  rw [remember_eq]
  apply build_nodup hk <;> rw [outside_remember]
  · exact outside_hidden_nodup hs hk
  · exact fun _ h => h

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
    (hf : find i page = some (v, c)) : ∀ {s : Page}, (outside locked page s).Nodup →
    (∀ x ∈ outside locked page s, x ∈ E) → i ∈ outside locked page s →
    find i (build locked page E s) = some (v, prune E c) := by
  intro s
  induction s with
  | nil => simp [outside]
  | cons k w a b iha ihb =>
    intro hs hE hi
    have hiE := hE i hi
    rcases cases locked page E k w a b with ⟨v', c', _, hg, hb, ho⟩ | ⟨hn, hb, ho⟩ <;>
      rw [hb] <;> rw [ho] at hE hi hs <;> obtain ⟨_, hs⟩ := List.nodup_cons.1 hs
    · by_cases hk : k = i
      · subst hk
        rw [hf] at hg
        cases hg
        simp [find]
      · have hib : i ∈ outside locked page b := by
          rcases List.mem_cons.1 hi with h | h
          · exact absurd h.symm hk
          · exact h
        have := ihb hs (fun x h => hE x (by simp [h])) hib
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
      obtain ⟨sa, sb, hd⟩ := List.nodup_append.1 hs
      have ha : ∀ x ∈ outside locked page a, x ∈ E := fun x h => hE x (by simp [h])
      have hb : ∀ x ∈ outside locked page b, x ∈ E := fun x h => hE x (by simp [h])
      rcases hi' with h | h
      · exact find_cons.2 (.inr (.inl ⟨hk, iha sa ha h⟩))
      · have hna : find i (build locked page E a) = none :=
          find_none fun h' => hd i (mem_outside hiE h') i h rfl
        exact find_cons.2 (.inr (.inr ⟨hk, hna, ihb sb hb h⟩))

/-- A locked element keeps its value. Its content only loses elements that are now
outside of locks. -/
theorem frozen {locked shadow known i v c} (hs : (ids shadow).Nodup)
    (hl : locked i = true) (hf : find i known = some (v, c))
    (hi : i ∈ outside locked known shadow) :
    find i (sync locked shadow known) = some (v, prune (outside locked known shadow) c) :=
  build_find hl hf (outside_nodup hs) (fun _ h => h) hi

theorem prune_eq {E} : ∀ {p : Page}, (∀ x ∈ ids p, x ∉ E) → prune E p = p := by
  intro p
  induction p with
  | nil => simp [prune]
  | cons i w a b iha ihb => grind [prune, ids]

/-- If nothing is needed outside, a locked element doesn't change at all. -/
theorem frozen_exactly {locked shadow known i v c} (hs : (ids shadow).Nodup)
    (hl : locked i = true) (hf : find i known = some (v, c))
    (hi : i ∈ outside locked known shadow)
    (hn : ∀ x ∈ ids c, x ∉ outside locked known shadow) :
    find i (sync locked shadow known) = some (v, c) := by
  rw [frozen hs hl hf hi, prune_eq hn]

/-! ### Law 7: no lost locks -/

theorem find_some {x} : ∀ {p : Page}, x ∈ ids p → ∃ v c, find x p = some (v, c) := by
  intro p hx
  rcases h : find x p with _ | ⟨v, c⟩
  · exfalso
    induction p with
    | nil => simp [ids] at hx
    | cons i w a b iha ihb =>
      obtain ⟨h1, h2, h3⟩ := find_cons_none.1 h
      rcases mem_cons.1 hx with rfl | hx | hx
      · exact h1 rfl
      · exact iha hx h2
      · exact ihb hx h3
  · exact ⟨v, c, rfl⟩

/-- Finding an element inside of another one gives the same result as on the page. -/
theorem find_inside {i j v w c d} : ∀ {p : Page}, (ids p).Nodup →
    find j p = some (w, d) → find i d = some (v, c) → find i p = some (v, c) := by
  intro p
  induction p with
  | nil => simp [find]
  | cons k u a b iha ihb =>
    intro h hj hi
    obtain ⟨h1, h2, h3, h4, h5⟩ := nodup_cons.1 h
    have hid := (find_mem hi).1
    rcases find_cons.1 hj with ⟨rfl, _, rfl⟩ | ⟨_, hj⟩ | ⟨_, _, hj⟩
    · exact find_cons.2 (.inr (.inl ⟨fun e => h1 (e ▸ hid), hi⟩))
    · have := (find_mem hj).2 i hid
      exact find_cons.2 (.inr (.inl ⟨fun e => h1 (e ▸ this), iha h3 hj hi⟩))
    · have := (find_mem hj).2 i hid
      exact find_cons.2 (.inr (.inr ⟨fun e => h2 (e ▸ this),
        find_none fun h => h5 i h this, ihb h4 hj hi⟩))

theorem find_prune {E i v c} : ∀ {p : Page}, (ids p).Nodup → find i p = some (v, c) →
    i ∈ ids (prune E p) → find i (prune E p) = some (v, prune E c) := by
  intro p
  induction p with
  | nil => simp [find]
  | cons k u a b iha ihb =>
    intro h hf hm
    obtain ⟨h1, h2, h3, h4, h5⟩ := nodup_cons.1 h
    by_cases hk : k ∈ E
    · simp only [prune, hk, ite_true] at hm ⊢
      have hib := (mem_prune hm).1
      rcases find_cons.1 hf with ⟨rfl, _, _⟩ | ⟨_, hf⟩ | ⟨_, _, hf⟩
      · exact absurd hib h2
      · exact absurd hib (h5 i (find_mem hf).1)
      · exact ihb h4 hf hm
    · simp only [prune, hk, ite_false] at hm ⊢
      rcases find_cons.1 hf with ⟨rfl, rfl, rfl⟩ | ⟨hne, hf⟩ | ⟨hne, hn, hf⟩
      · simp [find]
      · have hia := (find_mem hf).1
        rcases mem_cons.1 hm with h | hm | hm
        · exact absurd h.symm hne
        · exact find_cons.2 (.inr (.inl ⟨hne, iha h3 hf hm⟩))
        · exact absurd (mem_prune hm).1 (h5 i hia)
      · have hib := (find_mem hf).1
        rcases mem_cons.1 hm with h | hm | hm
        · exact absurd h.symm hne
        · exact absurd hib (h5 i (mem_prune hm).1)
        · exact find_cons.2 (.inr (.inr ⟨hne,
            find_none fun h => h5 i (mem_prune h).1 hib, ihb h4 hf hm⟩))

/-- A locked element keeps its value until its own release, or until the server removes
it. This also holds while it is hidden, and no matter where the server moves it. -/
theorem locked_kept {locked shadow known i v c} (hs : (ids shadow).Nodup)
    (hk : (ids known).Nodup) (hl : locked i = true) (hf : find i known = some (v, c))
    (hi : i ∈ ids shadow) : find i (remember locked shadow known) =
      some (v, prune (outside locked known shadow ++ hidden locked shadow known) c) := by
  have hn := unique_known (locked := locked) hs hk
  have hk' := outside_hidden_nodup (locked := locked) hs hk
  have top : ∀ {j w d}, locked j = true → find j known = some (w, d) →
      j ∈ outside locked known shadow ++ hidden locked shadow known →
      find j (remember locked shadow known) = some (w,
        prune (outside locked known shadow ++ hidden locked shadow known) d) := by
    intro j w d hl hf hj
    rw [remember_eq]
    apply build_find hl hf <;> rw [outside_remember]
    · exact hk'
    · exact fun _ h => h
    · exact hj
  by_cases hm : i ∈ ids (sync locked shadow known)
  · rcases mem_build hm with ho | ⟨j, w, d, hj, hlj, hg, hid⟩
    · exact top hl hf (by simp [ho])
    · -- inside of another visible lock
      have hd := find_nodup hk hg
      have eq : prune (outside locked known shadow ++ hidden locked shadow known) d
          = prune (outside locked known shadow) d := by
        apply prune_append
        intro x hx hh
        apply (mem_hidden.1 hh).2.2.2
        exact (find_mem (frozen hs hlj hg hj)).2 x hx
      obtain ⟨v', c', hf'⟩ := find_some (mem_prune hid).1
      have := find_inside hk hg hf'
      rw [hf] at this
      cases this
      exact find_inside hn (top hlj hg (by simp [hj]))
        (find_prune hd hf' (by rw [eq]; exact hid))
  · exact top hl hf (by simp [mem_hidden.2 ⟨(find_mem hf).1, hl, hi, hm⟩])

/-! ### Sessions -/

/-- A step replaces the server page (a diff) or the set of locks (an event or ack). The
order of acks is not restricted. -/
inductive Step where
  | diff (shadow : Page)
  | locks (locked : Nat → Bool)

structure State where
  shadow : Page
  locked : Nat → Bool
  /-- what the user sees -/
  page : Page
  /-- hidden locked elements -/
  parked : Page

def State.known (s : State) : Page := append s.page s.parked

def update (s : State) (locked : Nat → Bool) (shadow : Page) : State :=
  { shadow, locked, page := sync locked shadow s.known,
    parked := park locked shadow s.known }

def step (s : State) : Step → State
  | .diff shadow => update s s.locked shadow
  | .locks locked => update s locked s.shadow

structure Valid (s : State) : Prop where
  shadow : (ids s.shadow).Nodup
  known : (ids s.known).Nodup

/-- The server page never contains the same ID twice. -/
def ValidStep : Step → Prop
  | .diff shadow => (ids shadow).Nodup
  | .locks _ => True

theorem step_valid {s t} (h : Valid s) (ht : ValidStep t) : Valid (step s t) := by
  cases t with
  | diff shadow => exact ⟨ht, unique_known ht h.known⟩
  | locks locked => exact ⟨h.shadow, unique_known h.shadow h.known⟩

theorem session_valid : ∀ (steps : List Step) {s : State}, Valid s →
    (∀ t ∈ steps, ValidStep t) → Valid (steps.foldl step s) := by
  intro steps
  induction steps with
  | nil => intro s h _; exact h
  | cons t ts ih =>
    intro s h ht
    exact ih (step_valid h (ht t (by simp))) fun u hu => ht u (by simp [hu])

/-- Law 1: the page has unique IDs after every session. -/
theorem session_unique_ids (steps : List Step) {s : State} (h : Valid s)
    (ht : ∀ t ∈ steps, ValidStep t) : (ids (steps.foldl step s).page).Nodup := by
  have := (session_valid steps h ht).known
  rw [State.known, ids_append] at this
  exact (List.nodup_append.1 this).1

/-- Law 2: after any session, releasing all locks shows the server page. -/
theorem session_convergence (steps : List Step) (s : State) :
    (step (steps.foldl step s) (.locks fun _ => false)).page
      = (steps.foldl step s).shadow :=
  convergence _ _

/-- The element stays locked and part of the server page during the session. -/
def StaysLocked (i : Nat) : List Step → State → Prop
  | [], _ => True
  | t :: ts, s => (step s t).locked i = true ∧ i ∈ ids (step s t).shadow ∧
      StaysLocked i ts (step s t)

/-- Laws 5 and 7: as long as an element is locked, it keeps its value. This holds for
every order of acks, also if it was hidden in between. -/
theorem session_locked {i v} : ∀ (steps : List Step) {s : State} {c}, Valid s →
    (∀ t ∈ steps, ValidStep t) → StaysLocked i steps s →
    find i s.known = some (v, c) →
    ∃ c', find i (steps.foldl step s).known = some (v, c') := by
  intro steps
  induction steps with
  | nil => intro s c _ _ _ hf; exact ⟨c, hf⟩
  | cons t ts ih =>
    intro s c h ht hl hf
    have hv := step_valid h (ht t (by simp))
    obtain ⟨hl, hi, hr⟩ := hl
    have : ∃ c', find i (step s t).known = some (v, c') := by
      cases t with
      | diff shadow => exact ⟨_, locked_kept hv.shadow h.known hl hf hi⟩
      | locks locked => exact ⟨_, locked_kept hv.shadow h.known hl hf hi⟩
    obtain ⟨c', hf'⟩ := this
    exact ih hv (fun u hu => ht u (by simp [hu])) hr hf'

/-- Element 2 is locked and moves into the locked element 1. It is hidden until 1 is
released, and then still has its old value 0 instead of the new value 9. -/
example :
    let page := cons 1 0 nil (cons 2 0 nil nil)
    let start : State := { shadow := page, locked := fun _ => false, page, parked := nil }
    let steps := [.locks fun i => i == 1 || i == 2, .diff (cons 1 0 (cons 2 9 nil nil) nil)]
    let hidden := steps.foldl step start
    let released := step hidden (.locks fun i => i == 2)
    hidden.page = cons 1 0 nil nil ∧ released.page = cons 1 0 (cons 2 0 nil nil) nil := by
  decide

end Locks

#print axioms Locks.session_unique_ids
#print axioms Locks.session_convergence
#print axioms Locks.current_outside
#print axioms Locks.frozen_exactly
#print axioms Locks.session_locked
