;; Academic Research Attribution Chain
;; A decentralized system for tracking research papers, citations, and attributions

;; Constants
(define-constant contract-owner tx-sender)
(define-constant err-owner-only (err u100))
(define-constant err-not-found (err u101))
(define-constant err-already-exists (err u102))
(define-constant err-unauthorized (err u103))
(define-constant err-invalid-input (err u104))
(define-constant err-not-author (err u105))
(define-constant err-self-citation (err u106))

;; Data Variables
(define-data-var paper-sequence uint u0)
(define-data-var citation-sequence uint u0)
(define-data-var review-sequence uint u0)

;; Data Maps

;; Research Paper Storage
(define-map papers
  { paper-id: uint }
  {
    author: principal,
    title: (string-ascii 256),
    abstract: (string-ascii 1024),
    ipfs-hash: (string-ascii 64),
    timestamp: uint,
    citation-count: uint,
    peer-reviewed: bool,
    field: (string-ascii 64)
  }
)

;; Co-authors mapping
(define-map paper-coauthors
  { paper-id: uint, author: principal }
  { contribution-percentage: uint }
)

;; Citations tracking
(define-map citations
  { citation-id: uint }
  {
    citing-paper: uint,
    cited-paper: uint,
    timestamp: uint,
    context: (string-ascii 256)
  }
)

;; Citation relationship index
(define-map paper-citations
  { citing-paper: uint, cited-paper: uint }
  { citation-id: uint }
)

;; Peer reviews
(define-map peer-reviews
  { review-id: uint }
  {
    paper-id: uint,
    reviewer: principal,
    rating: uint,
    comments: (string-ascii 512),
    timestamp: uint
  }
)

;; Reviewer credentials
(define-map reviewers
  { reviewer: principal }
  {
    papers-reviewed: uint,
    reputation-score: uint,
    verified: bool
  }
)

;; Author statistics
(define-map author-stats
  { author: principal }
  {
    papers-published: uint,
    total-citations: uint,
    h-index: uint,
    joined-timestamp: uint
  }
)

;; Private Functions

(define-private (is-paper-author (paper-id uint) (user principal))
  (match (map-get? papers { paper-id: paper-id })
    paper (is-eq (get author paper) user)
    false
  )
)

(define-private (is-paper-coauthor (paper-id uint) (user principal))
  (is-some (map-get? paper-coauthors { paper-id: paper-id, author: user }))
)

(define-private (increment-citation-count (paper-id uint))
  (match (map-get? papers { paper-id: paper-id })
    paper 
      (map-set papers
        { paper-id: paper-id }
        (merge paper { citation-count: (+ (get citation-count paper) u1) })
      )
    false
  )
)

(define-private (update-author-citations (author principal))
  (let
    (
      (current-time (+ (var-get citation-sequence) u1))
      (stats (default-to 
        { papers-published: u0, total-citations: u0, h-index: u0, joined-timestamp: current-time }
        (map-get? author-stats { author: author })
      ))
    )
    (map-set author-stats
      { author: author }
      (merge stats { total-citations: (+ (get total-citations stats) u1) })
    )
  )
)

;; Public Functions

;; Register a new research paper
(define-public (publish-paper 
  (title (string-ascii 256))
  (abstract (string-ascii 1024))
  (ipfs-hash (string-ascii 64))
  (field (string-ascii 64))
)
  (let
    (
      (paper-id (+ (var-get paper-sequence) u1))
      (current-time paper-id)
      (stats (default-to 
        { papers-published: u0, total-citations: u0, h-index: u0, joined-timestamp: current-time }
        (map-get? author-stats { author: tx-sender })
      ))
    )
    (asserts! (> (len title) u0) err-invalid-input)
    (asserts! (> (len ipfs-hash) u0) err-invalid-input)
    
    ;; Store paper
    (map-set papers
      { paper-id: paper-id }
      {
        author: tx-sender,
        title: title,
        abstract: abstract,
        ipfs-hash: ipfs-hash,
        timestamp: current-time,
        citation-count: u0,
        peer-reviewed: false,
        field: field
      }
    )
    
    ;; Update author stats
    (map-set author-stats
      { author: tx-sender }
      (merge stats { 
        papers-published: (+ (get papers-published stats) u1),
        joined-timestamp: (get joined-timestamp stats)
      })
    )
    
    (var-set paper-sequence paper-id)
    (ok paper-id)
  )
)

;; Add co-author to a paper
(define-public (add-coauthor 
  (paper-id uint)
  (coauthor principal)
  (contribution-percentage uint)
)
  (begin
    (asserts! (is-paper-author paper-id tx-sender) err-not-author)
    (asserts! (<= contribution-percentage u100) err-invalid-input)
    (asserts! (not (is-eq coauthor tx-sender)) err-invalid-input)
    
    (map-set paper-coauthors
      { paper-id: paper-id, author: coauthor }
      { contribution-percentage: contribution-percentage }
    )
    (ok true)
  )
)

;; Create a citation
(define-public (cite-paper 
  (citing-paper-id uint)
  (cited-paper-id uint)
  (context (string-ascii 256))
)
  (let
    (
      (citation-id (+ (var-get citation-sequence) u1))
      (current-time citation-id)
    )
    (asserts! (not (is-eq citing-paper-id cited-paper-id)) err-self-citation)
    (asserts! (or 
      (is-paper-author citing-paper-id tx-sender)
      (is-paper-coauthor citing-paper-id tx-sender)
    ) err-unauthorized)
    (asserts! (is-some (map-get? papers { paper-id: citing-paper-id })) err-not-found)
    (asserts! (is-some (map-get? papers { paper-id: cited-paper-id })) err-not-found)
    (asserts! (is-none (map-get? paper-citations { 
      citing-paper: citing-paper-id, 
      cited-paper: cited-paper-id 
    })) err-already-exists)
    
    ;; Store citation
    (map-set citations
      { citation-id: citation-id }
      {
        citing-paper: citing-paper-id,
        cited-paper: cited-paper-id,
        timestamp: current-time,
        context: context
      }
    )
    
    ;; Create index
    (map-set paper-citations
      { citing-paper: citing-paper-id, cited-paper: cited-paper-id }
      { citation-id: citation-id }
    )
    
    ;; Update citation count
    (increment-citation-count cited-paper-id)
    
    ;; Update cited author's stats
    (match (map-get? papers { paper-id: cited-paper-id })
      cited-paper (update-author-citations (get author cited-paper))
      false
    )
    
    (var-set citation-sequence citation-id)
    (ok citation-id)
  )
)

;; Submit peer review
(define-public (submit-review
  (paper-id uint)
  (rating uint)
  (comments (string-ascii 512))
)
  (let
    (
      (review-id (+ (var-get review-sequence) u1))
      (current-time review-id)
      (reviewer-data (default-to
        { papers-reviewed: u0, reputation-score: u0, verified: false }
        (map-get? reviewers { reviewer: tx-sender })
      ))
    )
    (asserts! (is-some (map-get? papers { paper-id: paper-id })) err-not-found)
    (asserts! (not (is-paper-author paper-id tx-sender)) err-unauthorized)
    (asserts! (and (>= rating u1) (<= rating u5)) err-invalid-input)
    
    ;; Store review
    (map-set peer-reviews
      { review-id: review-id }
      {
        paper-id: paper-id,
        reviewer: tx-sender,
        rating: rating,
        comments: comments,
        timestamp: current-time
      }
    )
    
    ;; Update reviewer stats
    (map-set reviewers
      { reviewer: tx-sender }
      (merge reviewer-data { 
        papers-reviewed: (+ (get papers-reviewed reviewer-data) u1),
        reputation-score: (+ (get reputation-score reviewer-data) u10)
      })
    )
    
    (var-set review-sequence review-id)
    (ok review-id)
  )
)

;; Mark paper as peer-reviewed (requires multiple reviews)
(define-public (mark-peer-reviewed (paper-id uint))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (match (map-get? papers { paper-id: paper-id })
      paper
        (begin
          (map-set papers
            { paper-id: paper-id }
            (merge paper { peer-reviewed: true })
          )
          (ok true)
        )
      err-not-found
    )
  )
)

;; Verify reviewer
(define-public (verify-reviewer (reviewer principal))
  (let
    (
      (reviewer-data (default-to
        { papers-reviewed: u0, reputation-score: u0, verified: false }
        (map-get? reviewers { reviewer: reviewer })
      ))
    )
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    
    (map-set reviewers
      { reviewer: reviewer }
      (merge reviewer-data { verified: true })
    )
    (ok true)
  )
)

;; Read-only Functions

(define-read-only (get-paper (paper-id uint))
  (map-get? papers { paper-id: paper-id })
)

(define-read-only (get-citation (citation-id uint))
  (map-get? citations { citation-id: citation-id })
)

(define-read-only (get-review (review-id uint))
  (map-get? peer-reviews { review-id: review-id })
)

(define-read-only (get-author-stats (author principal))
  (map-get? author-stats { author: author })
)

(define-read-only (get-reviewer-info (reviewer principal))
  (map-get? reviewers { reviewer: reviewer })
)

(define-read-only (get-coauthor-contribution (paper-id uint) (author principal))
  (map-get? paper-coauthors { paper-id: paper-id, author: author })
)

(define-read-only (has-citation (citing-paper uint) (cited-paper uint))
  (is-some (map-get? paper-citations { citing-paper: citing-paper, cited-paper: cited-paper }))
)

(define-read-only (get-paper-count)
  (var-get paper-sequence)
)

(define-read-only (get-citation-count)
  (var-get citation-sequence)
)

(define-read-only (get-review-count)
  (var-get review-sequence)
)