defmodule Phoenix.LiveViewTest.E2E.KanbanLive do
  use Phoenix.LiveView

  alias Phoenix.LiveView.JS

  # Each send_update renders one column. Remove the card before inserting it
  # so the server never lists the same component in both columns.

  defmodule Card do
    use Phoenix.LiveComponent

    def render(assigns) do
      ~H"""
      <article id={@id}>{@title} <.badge /></article>
      """
    end

    defp badge(assigns), do: ~H"<b>badge</b>"
  end

  defmodule Column do
    use Phoenix.LiveComponent

    def update(%{move: {:insert, card}}, socket) do
      {:ok,
       socket
       |> update(:cards, &(&1 ++ [card]))
       |> stream_insert(:items, card)}
    end

    def update(%{move: {:delete, card}}, socket) do
      {:ok,
       socket
       |> update(:cards, &(&1 -- [card]))
       |> stream_delete(:items, card)}
    end

    def update(assigns, socket) do
      {:ok,
       socket
       |> assign(assigns)
       |> stream_configure(:items, dom_id: &"item-#{&1.id}")
       |> stream(:items, assigns.cards)}
    end

    def render(assigns) do
      ~H"""
      <section id={@id}>
        <div id={"#{@id}-cards"}>
          <.live_component
            :for={card <- @cards}
            module={Card}
            id={"card-#{card.id}"}
            title={card.title}
          />
        </div>
        <ul id={"#{@id}-items"} phx-update="stream">
          <li :for={{id, card} <- @streams.items} id={id}>{card.title}</li>
        </ul>
      </section>
      """
    end
  end

  @card %{id: 1, title: "Card"}

  def mount(_params, _session, socket) do
    {:ok,
     socket
     |> assign(card: @card, backlog: [], revision: 0)
     |> stream(:lanes, [%{id: 1}])}
  end

  def render(assigns) do
    ~H"""
    <%= for {from, to} <- [{"left", "right"}, {"right", "left"}] do %>
      <button phx-click={JS.push("move", value: %{from: from, to: to})}>
        {from} to {to}
      </button>
    <% end %>
    <div id="backlog" data-revision={@revision}>
      <.live_component
        :for={card <- @backlog}
        module={Card}
        id={"card-#{card.id}"}
        title={card.title}
      />
    </div>
    <.live_component module={Column} id="left" cards={[@card]} />
    <.live_component module={Column} id="right" cards={[]} />
    <ul id="lanes" phx-update="stream">
      <li :for={{id, _lane} <- @streams.lanes} id={id}>
        <.live_component module={Column} id="lane" cards={[]} />
      </li>
    </ul>
    """
  end

  def handle_event("move", %{"from" => from, "to" => to}, socket) do
    send_update(Column, id: from, move: {:delete, @card})
    send_update(Column, id: to, move: {:insert, @card})
    {:noreply, socket}
  end
end

defmodule Phoenix.LiveViewTest.E2E.KanbanLive.LayoutLive do
  use Phoenix.LiveView

  # One event moves the card from the backlog into the column and renders
  # the column in a different wrapper.

  defmodule Card do
    use Phoenix.LiveComponent

    def mount(socket), do: {:ok, assign(socket, count: 0)}

    def handle_event("inc", _params, socket), do: {:noreply, update(socket, :count, &(&1 + 1))}

    def render(assigns) do
      ~H"""
      <article id={@id}><button phx-click="inc" phx-target={@myself}>{@count}</button></article>
      """
    end
  end

  defmodule Column do
    use Phoenix.LiveComponent

    def render(assigns) do
      ~H"""
      <section id={@id}><.live_component :if={@has_card} module={Card} id="card" /></section>
      """
    end
  end

  def mount(_params, _session, socket) do
    {:ok, assign(socket, wide: false, revision: 0)}
  end

  def render(assigns) do
    ~H"""
    <button phx-click="move">move</button>
    <div id="backlog" data-revision={@revision}>
      <.live_component :if={!@wide} module={Card} id="card" />
    </div>
    <div :if={!@wide} class="narrow">
      <.live_component module={Column} id="column" has_card={@wide} />
    </div>
    <hr />
    <div :if={@wide} class="wide">
      <.live_component module={Column} id="column" has_card={@wide} />
    </div>
    """
  end

  def handle_event("move", _params, socket), do: {:noreply, assign(socket, :wide, true)}
end
